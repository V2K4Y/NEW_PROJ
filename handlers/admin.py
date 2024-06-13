import os, random, re, subprocess, sys
from base64 import urlsafe_b64decode, urlsafe_b64encode
from datetime import datetime
from dateutil import tz
from hashlib import sha256
from uuid import uuid4
from zipfile import ZipFile, ZIP_DEFLATED
from pypandoc import convert_file
from collections import OrderedDict
from werkzeug.security import gen_salt
import aiohttp

import asyncio
from tornado.ioloop import IOLoop
from tornado.web import HTTPError, escape
from uuid import uuid4

from settings import (broadcastUpdate, externalServices,
                      privilegeClientL1L2L3L4Creation, replaceImage,
                      replaceSupSub, sendMailNotification, createMenuJson, getDateUnitUsingDaysgap, getWhitelabelClientMediaLocation, saveImageFileUsingFileHandle,
                      seo_transform, getTopicTagIdsWhichMustHasPassage, trackL0L1L2AddUpdateOperation, removeOtherPaymentGateway, getCurrencyDetailsByCurrencyId, requestHandlerErrorLogging,
                      get_fcm_oauth_access_token)

from . import services
from .base import (BaseHandler, adminauthenticated, privdomainauthenticated,
                   userLevel5, userLevel6, userLevel8, userLevel7, techTeam, salesTeam, customerSupport, contentTeam, techManager, userAccessByRole)
from .wl_admin import chain_subscribe


# Function to send Password to registered Mobile Number
async def sendPassword(code, mobile_no):
    msg = 'Your temporary new password for https://testseries.edugorilla.com/ is: %s\n\nKindly update it from "My Profile" after next login.' % code
    request_headers = {
        'Content-Type': 'application/json',
        'apikey'      : os.getenv('MSG_GATEWAY_API_KEY')                # 'apikey' must be into header
    }

    request_payload = {
        'senderId': os.getenv('MSG_GATEWAY_SENDER_ID'),                 # Sender ID assigned to the account
        'number'  : [mobile_no],
        'message' : msg
    }

    async with aiohttp.ClientSession() as session:
        await session.post(os.getenv('MSG_GATEWAY_URL'), data=escape.json_encode(request_payload), headers=request_headers)


async def duplicateL5Data(connection, client_id, source_l5_id, new_l4_id, l5_marking_data = None):
    def getUpdatedL5MarkingData(source_l5_data, l5_marking_data):
        # Update Marking for qdata and sect_data
        qdata = escape.json_decode(source_l5_data['qdata'])
        sect_data = escape.json_decode(source_l5_data['sect_data'])
        # update sect_data marking
        for sec_id in sect_data.keys():
            sect_data[sec_id]['slug_pos'] = [l5_marking_data['pos_mark']]
            sect_data[sec_id]['slug_neg'] = [l5_marking_data['neg_mark']]
            sect_data[sec_id]['max_marks'] = l5_marking_data['pos_mark'] * sect_data[sec_id]['q_count']
            sect_data[sec_id]['dist_pos'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['pos_mark']]]         # taken 1 constant vlaue for single question
            sect_data[sec_id]['dist_neg'] = [[1, sect_data[sec_id]['q_count'], l5_marking_data['neg_mark']]]         # taken 1 constant vlaue for single question

        # Update qdata(questions) marking
        for sec_idx, sec in enumerate(qdata['sec_details']):
            for q_idx, que in enumerate(sec['sec_questions']):
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['neg_marks'] = l5_marking_data['neg_mark']
                qdata['sec_details'][sec_idx]['sec_questions'][q_idx]['max_marks'] = l5_marking_data['pos_mark']

        return [source_l5_data['test_name'], escape.json_encode(qdata), source_l5_data['answer'], escape.json_encode(sect_data), source_l5_data['duration'], source_l5_data['sol_passage']]

    async with connection.transaction():
        # Update eg_tests
        if l5_marking_data is None:
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, section_id, sol_passage)
                    SELECT test_name, qdata, answer, sect_data, duration, $2, sol_passage
                    FROM eg_tests WHERE ID = $1
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, source_l5_id, new_l4_id)
        else:
            q = '''
                SELECT test_name, qdata, answer, sect_data, duration, sol_passage
                FROM eg_tests WHERE ID = $1;
                '''
            source_l5_data = await connection.fetchrow(q, source_l5_id)
            modified_l5_data = getUpdatedL5MarkingData(source_l5_data, l5_marking_data)
            q = '''
                INSERT INTO eg_tests(test_name, qdata, answer, sect_data, duration, sol_passage, section_id)
                    VALUES($1, $2, $3, $4, $5, $6, $7)
                RETURNING ID;
                '''
            new_l5_id = await connection.fetchval(q, *modified_l5_data, new_l4_id)

        # Update eg_test_meta
        q = '''
            INSERT INTO eg_test_meta(ID, test_submitted_count, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, 
                    custom_features, has_passage, qp_percent, qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, 
                    qc_review_completed, qc_review_pass_count, last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, 
                    test_qc_pass, last_date_marks_updated, total_question_count, topic_wise_test, has_sol_passage)
                SELECT $1, 0, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, custom_features, has_passage, qp_percent, 
                    qp_count, last_date_qp_activity, qc_completed, qc_pass_count, last_date_qc_pass_activity, qc_review_completed, qc_review_pass_count, 
                    last_date_qc_review_pass_activity, qc_review_fail_count, last_date_qc_review_fail_activity, test_qc_pass, last_date_marks_updated, 
                    total_question_count, topic_wise_test, has_sol_passage
                FROM eg_test_meta WHERE ID = $2;
            '''
        await connection.execute(q, new_l5_id, source_l5_id)

        # Update eg_question_quality_check_tracking
        q = '''
            INSERT INTO eg_%s_question_quality_check_tracking(test_id, sec_id, q_id, lang_code, status, qc_user_id, qc_date, qc_review_user_id, 
                    passed_qc_review_fail_comment, qc_review_date, qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_screenshots, 
                    passed_qc_review_fail_user_id, passed_qc_review_fail_date, auto)
                SELECT $1, sec_id, q_id, lang_code, status, qc_user_id, qc_date, qc_review_user_id, passed_qc_review_fail_comment, qc_review_date, 
                    qc_review_fail_comment, qc_review_fail_screenshots, passed_qc_review_fail_screenshots, passed_qc_review_fail_user_id, passed_qc_review_fail_date, 
                    TRUE
                FROM eg_%s_question_quality_check_tracking WHERE test_id = $2;
            ''' % (client_id, client_id)
        await connection.execute(q, new_l5_id, source_l5_id)

        # Update eg_question_question_pass_tracking
        q = '''
            INSERT INTO eg_%s_question_question_pass_tracking(test_id, sec_id, q_id, lang_code, qp_user_id, qp_date, qp_review_fail_user_id, qp_review_fail_date, 
                    qp_review_fail_comment, qp_review_fail_screenshots, status, auto)
                SELECT $1, sec_id, q_id, lang_code, qp_user_id, qp_date, qp_review_fail_user_id, qp_review_fail_date, qp_review_fail_comment, 
                    qp_review_fail_screenshots, status, TRUE
                FROM eg_%s_question_question_pass_tracking WHERE test_id = $2;
            ''' % (client_id, client_id)
        await connection.execute(q, new_l5_id, source_l5_id)

        # Update eg_global_question_tag_mapping
        q = '''
            INSERT INTO eg_global_question_tag_mapping(l5_id, sec_id, q_id, que_topic_id, lang_id, difficulty_level, que_signature, que_template, total_option, order_sign_idx_0, pid, last_updated)
                SELECT $1, sec_id, q_id, que_topic_id, lang_id, difficulty_level, que_signature, que_template, total_option, order_sign_idx_0, pid, last_updated
                FROM eg_global_question_tag_mapping WHERE l5_id = $2;
            '''
        await connection.execute(q, new_l5_id, source_l5_id)

        q = '''
            SELECT exam_id FROM eg_sections WHERE ID = $1 AND level = 4;
            '''
        new_l2_id = await connection.fetchval(q, new_l4_id)
     
        q = '''
            INSERT INTO eg_l2_id_global_question_tags_mapping(que_tag_id, l2_id)
                SELECT DISTINCT ON (que_topic_id) que_topic_id, $2 FROM eg_global_question_tag_mapping
                WHERE l5_id = $1 AND que_topic_id NOT IN (
                    SELECT que_tag_id FROM eg_l2_id_global_question_tags_mapping WHERE l2_id = $2
                );
            '''
        await connection.execute(q, source_l5_id, new_l2_id)

    return new_l5_id


class HomePage(BaseHandler):
    @privdomainauthenticated
    @userLevel8
    def get(self):
        self.render("admin/homepage.html")


class UserCreate(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/user_create.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        user_name = await self.sanitize_input(self.get_body_argument('user_name'))
        user_phone = self.get_body_argument('user_phone')
        user_email = await self.sanitize_input(self.get_body_argument('user_email'))
        user_pass = await self.sanitize_input(self.get_body_argument('user_pass'))
        state = self.get_body_argument('state')
        city = self.get_body_argument('city')
        qualification = self.get_body_argument('qualification')

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Phone Check
                q = "SELECT COUNT(1) FROM eg_users WHERE user_phone=$1;"
                if await connection.fetchval(q, user_phone):
                    self.settings['log'].info(" >> Phone number already registered with user.")
                    return self.write('<h1>Phone number already registered with user.</h1>')
                # Email Check
                q = "SELECT COUNT(1) FROM eg_users WHERE user_email=$1;"
                if await connection.fetchval(q, user_email):
                    self.settings['log'].info(" >> Email already registered with user.")
                    return self.write('<h1>Email already registered with user.</h1>')
                ####################################
                # Insert into eg_users
                q = "INSERT INTO eg_users (user_name, user_email, user_pass, user_phone) VALUES ($1, $2, $3, $4) RETURNING ID;"
                uid = await connection.fetchval(q, user_name, user_email, self.hash_password(user_pass), user_phone)
                # Insert into eg_usermeta
                q = "INSERT INTO eg_usermeta (user_id, meta_key, meta_value) VALUES($1, 'city', $2), \
                                                                                    ($1, 'state', $3), \
                                                                                    ($1, 'qualification', $4), \
                                                                                    ($1, 'coi', '[]'), \
                                                                                    ($1, 'profile_pic', '');"
                await connection.execute(q, uid, city, state, qualification)
        self.redirect("/admin")


class addUserForExam(BaseHandler):
    @privdomainauthenticated
    @adminauthenticated
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            return self.render("admin/add_user_for_exams.html")

        elif action == "get_l1_data":
            l0_id = int(self.get_argument('l0_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EE.ID, EE.exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    WHERE EE.parent_id = $1 AND EE.level = 1
                    ORDER BY EES.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, l0_id)
            response_ds = [[_['id'], _['exam_name']] for _ in res]

            return self.write_api_response(response_ds)

        elif action == "get_l2_data":
            l1_id = int(self.get_argument('l1_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EE.ID, EE.exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    WHERE EE.parent_id = $1 AND EE.level = 2
                    ORDER BY EES.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, l1_id)
            response_ds = [[_['id'], _['exam_name']] for _ in res]

            return self.write_api_response(response_ds)

        elif action == "get_user_email":
            email = await self.sanitize_input(self.get_argument('email'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EU.ID AS id, EU.user_email AS email
                    FROM eg_%s_users AS EU
                    WHERE user_email = $1
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, email)
            response_ds = []
            if not res:
                return self.write_api_response('', False, "Data Not Found!")
            response_ds = [res['id'], res['email']]

            return self.write_api_response(response_ds)

    @privdomainauthenticated
    @adminauthenticated
    async def post(self):
        action = self.get_argument('action')

        if action == 'update_l1_user':
            l1_user_data = escape.json_decode(self.get_argument('l1_user_data'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_l1_user_mapping(l1_id, user_id)
                        VALUES($1, $2)
                        ON CONFLICT(l1_id) DO UPDATE SET user_id = $2;
                        '''
                    await connection.executemany(q, l1_user_data)

            return self.write_api_response(1)
        
        elif action == 'update_l2_user':
            l2_user_data = escape.json_decode(self.get_argument('l2_user_data'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_l2_user_mapping(l2_id, user_id)
                        VALUES($1, $2)
                        ON CONFLICT(l2_id) DO UPDATE SET user_id = $2;
                        '''
                    await connection.executemany(q, l2_user_data)

            return self.write_api_response(1)


class RenameTestSection(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/rename_test_section.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        L5 = int(self.get_body_argument('L5'))
        L5_Section = self.get_body_argument('L5_Section')
        lang_code = self.get_body_argument('lang_code')
        new_L5_Section = self.get_body_argument('new_L5_Section')

        # Read from DB
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = await connection.fetchval(q, L5)

        # Rename
        qdata = escape.json_decode(qdata)
        for section in qdata['sec_details']:
            if section['sec_id'] == L5_Section:
                section['sec_name'][lang_code] = new_L5_Section
                break

        # Update DB
        qdata = escape.json_encode(qdata)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, L5)

        self.redirect("/admin/rename_test_section")


class PluggableImportFromJSON(BaseHandler):
    @userLevel6
    def get(self):
        if self.get_argument('new_import', None):
            self.render("admin/pluggable_import/new_import.html")
        elif self.get_argument('ongoing_import', None):
            self.render("admin/pluggable_import/ongoing_imports.html")
        else:
            self.render("admin/pluggable_import/homepage.html")

    @userLevel6
    async def post(self):
        data_map  = self.request.body
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_all_imports (origin_wl_id, import_type, import_status, import_date) VALUES ($1, 'JSON', 0, $2) RETURNING ID;"
                session_id = await connection.fetchval(q, self.eg_hosttable_prefix, datetime.now(tz.gettz('Asia/Kolkata')))
        folder_path = "%s/%s" % (os.getenv('PLUGGABLE_IMPORT_QUEUE_PATH'), session_id)
        os.mkdir(folder_path)
        file_path = "%s/%s" % (folder_path, 'data_map.json')
        with open(file_path, 'wb') as f:
            f.write(data_map)
        data = {
            'session_id': session_id,
            'eg_hosttable_prefix': self.eg_hosttable_prefix,
            'user_cookie' : self.get_cookie( "eg_user" )
            }
        agent_url = 'http://localhost:%s/process_queues/pluggable_import' % os.getenv('BROADCAST_AGENT_PORT')
        await externalServices(self.settings['log'], agent_url, data)

        data_map = escape.json_decode(data_map)
        if 'source_data' in data_map and data_map['source_data'] == 'scrap_data':
            self.write_api_response(session_id)

class L3Tagging(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            return self.render("admin/l3_tagging.html")

        elif action == "get_l3_data_with_tags":
            l2_id = int(self.get_argument('l2_id'))

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT tag_name_1 AS l3_tag_name_in_eng, ID FROM eg_l3_tags;'
                l3_tags = await connection.fetch(q)
                q = '''
                    SELECT ES.ID AS l3_id, ES.section_name AS l3_name, ELTNM.l3_tag_id AS l3_tag_id
                    FROM eg_sections AS ES
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                    LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = ES.ID
                    WHERE ES.exam_id = $1 AND ES.level = 3
                    ''' % self.eg_hosttable_prefix
                l3_tag_id_data = await connection.fetch(q, l2_id)

            response_ds = dict()
            response_ds['l3_tags'] = [[_['id'], _['l3_tag_name_in_eng']] for _ in l3_tags]
            response_ds['l3_data'] = [[_['l3_id'], _['l3_name'], _['l3_tag_id'] if _['l3_tag_id'] else None] for _ in l3_tag_id_data]

            return self.write_api_response(response_ds)

        elif action == "get_pending_l3_tagging_data":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, ES.section_name AS l3_name
                    FROM eg_sections AS ES
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = ES.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = ES.ID
                    WHERE ES.level = 3 AND ELTNM.l3_tag_id IS NULL;
                    ''' % self.eg_hosttable_prefix
                db_result = await connection.fetch(q)
                response_ds = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l3_name']] for _ in db_result]

            return self.write_api_response(response_ds)

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        tag_data = escape.json_decode(self.get_argument('tag_data'))

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_l3_tag_name_mapping(l3_id, l3_tag_id)
                    VALUES($1, $2)
                    ON CONFLICT(l3_id) DO UPDATE SET l3_tag_id = $2;
                    '''
                await connection.executemany(q, tag_data)

        self.write_api_response(1)


class TaxonomyCreateHome(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/taxonomy_home.html")


class FreshDeskGetQuestionDetails(BaseHandler):
    @userLevel8
    async def get(self):
        if self.eg_hosttable_prefix not in [self.settings['whitelabel_priviledge_client_id'], 2]:
            # Currently this is needed by careerbreeder team as well
            return self.write_api_response("", False, "Not allowed on this domain")

        action = self.get_argument('action', None)
        if action is None:
            return self.render("admin/freshdesk_get_question_details.html")

        if action == 'get_question_details':
            test_id = int(self.get_argument('test_id'))
            qid = self.get_argument('qid')
            sec_id = self.get_argument('sec_id')

            max_edit_history_rows = 10

            async with self.settings['pool'].acquire() as connection:
                # Check the test's origin id
                q = "SELECT origin_wl_id FROM eg_test_meta WHERE ID = $1;"
                origin_wl_id = await connection.fetchval(q, test_id)
                if origin_wl_id != self.eg_hosttable_prefix:
                    return self.write_api_response('', False, "You can't edit the Other WhiteLabel Client's created test")

                # Get test data and location
                q = '''
                    SELECT L5.qdata, L5.answer, L5.sol_passage,
                           L0.ID AS l0_id, L0.exam_name AS l0_name, L1.ID AS l1_id, L1.exam_name AS l1_name, L2.ID AS l2_id, L2.exam_name AS l2_name, L3.ID AS l3_id, 
                           L3.section_name AS l3_name, L4.ID AS l4_id, L4.section_name AS l4_name, L5.ID AS l5_id, L5.test_name AS l5_name, ESS.ID AS is_test_accessible
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    LEFT JOIN eg_%s_section_subscription AS ESS ON ESS.ID = L3.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L5.ID = $1;
                    ''' % self.eg_hosttable_prefix
                result_test_details = await connection.fetchrow(q, test_id)

                if not result_test_details:
                    return self.write_api_response('', False, "No Data found")

                '''
                "question_edit_history" and "test_edit_history" may not be same for very old questions. Because in the initial days test level tagging
                was being done and didn't include question level tagging. Hence in such cases whatever edit history is associated with a question it has to be inferred from test level data.
                '''
                # Get question edit history
                q = '''
                    SELECT EU.user_name, QIA.date_created::TEXT
                    FROM eg_1_question_input_analytics AS QIA
                    INNER JOIN eg_1_users AS EU ON EU.ID = QIA.user_id
                    WHERE QIA.test_id=$1 AND QIA.sec_id=$2 AND QIA.q_id=$3
                    ORDER BY QIA.date_created DESC LIMIT $4;
                    '''
                question_edit_history = await connection.fetch(q, test_id, sec_id, qid, max_edit_history_rows)

                # Get test edit history even after running a query at "question" level as well.
                # We do so because the concept of storing "q_id" "sec_id" came later. And hence most of the entries in table "eg_1_question_input_analytics" are un-tagged.
                q = '''
                    SELECT EU.user_name, QIA.date_created::TEXT
                    FROM eg_1_question_input_analytics AS QIA
                    INNER JOIN eg_1_users AS EU ON EU.ID = QIA.user_id
                    WHERE QIA.test_id=$1
                    ORDER BY QIA.date_created DESC LIMIT $2;
                    '''
                test_edit_history = await connection.fetch(q, test_id, max_edit_history_rows)

                # Get QC details of this question
                q = '''
                    SELECT lang_code
                    FROM eg_%s_question_quality_check_tracking
                    WHERE test_id=$1 AND sec_id=$2 AND q_id=$3 AND status
                    ORDER BY qc_date DESC;
                    ''' % self.eg_hosttable_prefix
                qc_details = await connection.fetch(q, test_id, sec_id, qid)

            response_ds = {
                'test_hierarchy_ids': None,
                'test_location': None,
                'test_edit_history': [],
                'question_edit_history': [],
                'max_edit_history_rows': max_edit_history_rows,
                'passage': None,
                'sol_passage': None,
                'sec_name': None,
                'idx_que': None,
                'q_data': None,
                'q_ans': None,
                'qc_details': [],
                'is_test_accessible': None
            }

            if result_test_details:
                # Update test hierarchy ids
                response_ds['test_hierarchy_ids'] = [
                    result_test_details['l0_id'], result_test_details['l1_id'], result_test_details['l2_id'],
                    result_test_details['l3_id'], result_test_details['l4_id'], result_test_details['l5_id']
                ]

                # Update test location
                response_ds['test_location'] = [
                    result_test_details['l0_name'], result_test_details['l1_name'], result_test_details['l2_name'],
                    result_test_details['l3_name'], result_test_details['l4_name'], result_test_details['l5_name']
                ]

                # Update edit history data
                response_ds['test_edit_history'] = list(map(lambda row: [row['user_name'], row['date_created']], test_edit_history))
                response_ds['question_edit_history'] = list(map(lambda row: [row['user_name'], row['date_created']], question_edit_history))

                # Update QC details
                response_ds['qc_details'] = list(map(lambda row: int(row['lang_code']), qc_details))

                # Check for is_test is accessible
                response_ds['is_test_accessible'] = True if result_test_details['is_test_accessible'] else False
                # Update question related data
                qdata = escape.json_decode(result_test_details['qdata'])
                answer = escape.json_decode(result_test_details['answer'])
                sol_passage = escape.json_decode(result_test_details['sol_passage']) if result_test_details['sol_passage'] else dict()
                for section in qdata['sec_details']:
                    if section['sec_id'] == sec_id:
                        for idx_que, question in enumerate(section['sec_questions']):
                            if question['qid'] == qid:
                                if question.get('pid') is not None:
                                    response_ds['passage'] = section['passages'][question['pid']]
                                if question.get('spid') is not None:
                                    response_ds['sol_passage'] = sol_passage[sec_id][question['spid']]
                                response_ds['sec_name'] = section['sec_name']
                                response_ds['idx_que'] = idx_que
                                response_ds['q_data'] = question['que']
                                response_ds['q_ans'] = answer[section['sec_id']][qid]
                                break
                        break
                if response_ds['q_data'] is None:
                    return self.write_api_response("", False, "Question Deleted!")
            return self.write_api_response(response_ds)


class FreshDeskGetClientDetails(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("admin/freshdesk_get_client_details.html")

        if action == 'get_client_details':
            client_id = self.get_argument('client_id')
            choose_fields = ['contact_email','contact_no','name_brand']
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EWC.id, EWCM.meta_key, EWCM.meta_value, EWC.fqdn
                    FROM eg_whitelabel_clients as EWC
                    INNER JOIN eg_whitelabel_client_meta AS EWCM ON EWCM.client_id=EWC.id
                    WHERE EWC.id = $1 and EWCM.meta_key = ANY($2::text[]);
                    '''
                result = await connection.fetch(q, int(client_id), choose_fields)
                
            if result:
                response_ds = dict()
                for res in result:
                    response_ds[res['meta_key']] = res['meta_value']
                response_ds['fqdn'] = result[0]['fqdn']
                response_ds['id'] = result[0]['id']
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid request!")


class RenderTest(BaseHandler):
    '''
    The main idea behind this is to assist the content team in viewing tests,
    that aren't visible to the world, but should be reviewed before it goes live.
    '''
    @privdomainauthenticated
    @userLevel8
    def get(self):
        self.render("admin/render_test.html")

    @privdomainauthenticated
    @userLevel8
    def post(self):
        L5_id = self.get_body_argument('L5')
        if not L5_id.isdigit():
            return self.write("<h1>Invalid Value</h1>")
        self.redirect("/testapp/%s?render=test_mode" % L5_id)


class GetQueShuffleMap(BaseHandler):
    @privdomainauthenticated
    @userLevel8
    async def get(self):
        action = self.get_argument("action", None)
        if action is None:
            # Nomal page render
            self.render("admin/get_que_shuffle_map.html")

        elif action == 'check_domain_exists':
            # To validate the domain entered by the end user
            domain = self.get_argument('domain')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT COUNT(1) FROM eg_whitelabel_clients WHERE domain=$1;"
                    res = await connection.fetchval(q, domain)
            if res:
                return self.write("1")
            return self.write("0")

        elif action == 'get_l5_location':
            # To get the location of the L5 id passed by the user
            l5_id = self.get_argument('l5_id')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2, L3.section_name AS L3, L4.section_name AS L4, L5.test_name AS L5
                        FROM eg_tests AS L5
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                        INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                        WHERE L5.ID = $1;'''
                    res = await connection.fetchrow(q, int(l5_id))
            location = [res['l0'], res['l1'], res['l2'], res['l3'], res['l4'], res['l5']]
            return self.write(escape.json_encode(location))

class EditQueContinuityData(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/edit_question_continuity_data.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        testid = int(self.get_body_argument('testid'))
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                qdata = escape.json_decode(await connection.fetchval(q, testid))
                update_needed = False
                for sec in qdata['sec_details']:
                    order_sign_input_data = self.get_body_arguments("sec_order_sign_%s" % sec['sec_id'])
                    print(order_sign_input_data)
                    shuffling = self.get_body_argument("sec_shuffling_%s" % sec['sec_id'], None) == '1'
                    # Update for shuffling flag
                    if shuffling != sec['shuffling']:
                        sec['shuffling'] = shuffling
                        update_needed = True

                    if 'passages' in sec and len(sec['passages']) > 0:
                        # If the passage exist in any question of the section then the "follow previous" option cannot be changed from here.
                        continue
                    # Update for order-signature
                    order_sign_input_data = {int(_) for _ in order_sign_input_data}
                    group_code = 0
                    for idx_que, que in enumerate(sec['sec_questions']):
                        order_sign = [idx_que, group_code]
                        if order_sign != que['order_sign']:
                            print('  | Upadating %s --> %s' % (str(que['order_sign']), str(order_sign)))
                            que['order_sign'] = order_sign
                            update_needed = True
                        if idx_que+1 not in order_sign_input_data:
                            group_code += 1
                if update_needed:
                    qdata = escape.json_encode(qdata)
                    q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                    await connection.execute(q, qdata, testid)
        self.redirect("/admin/edit_question_continuity_data")


class feedbackCallAssistance(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        self.render("admin/feedback_call_assistance.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        if self.get_argument('exam_name'):
            name = self.get_argument('exam_name')
            name = '%' + name.strip() + '%'
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT ID, exam_name, level FROM eg_exams WHERE exam_name ILIKE $1;"
                    res1 = await connection.fetch(q, name)
                    q = "SELECT ID, section_name, level FROM eg_sections WHERE section_name ILIKE $1 AND origin_wl_id=1;"
                    res2 = await connection.fetch(q, name)
                    insight = []
                    for _ in res1+res2:
                        if _['level'] == 0:
                            insight.append([0, [_['exam_name']]])
                        if _['level'] == 1:
                            q = '''
                                SELECT L0.exam_name AS L0, L1.exam_name AS L1
                                FROM eg_exams AS L0
                                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                                WHERE L1.ID = $1;
                                '''
                            res = await connection.fetchrow(q, _['id'])
                            if res is None: continue
                            insight.append([1, [res['l0'], res['l1']]])
                        elif _['level'] == 2:
                            q = '''
                                SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2
                                FROM eg_exams AS L0
                                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                                WHERE L2.ID = $1;
                                '''
                            res = await connection.fetchrow(q, _['id'])
                            if res is None: continue
                            insight.append([2, [res['l0'], res['l1'], res['l2']]])
                        elif _['level'] == 3:
                            q = '''
                                SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2, L3.section_name AS L3
                                FROM eg_exams AS L0
                                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                                WHERE L3.ID = $1;
                                '''
                            res = await connection.fetchrow(q, _['id'])
                            if res is None: continue
                            insight.append([3, [res['l0'], res['l1'], res['l2'], res['l3']]])
            self.write_api_response(insight)

##################################################################################################

class NotificationHome(BaseHandler):
    @privdomainauthenticated
    @userLevel5
    async def get(self):
        action = self.get_argument('action')

        if action == 'home':
            # HTML render for home
            self.render("admin/notifications/home.html")

        elif action == 'msg_add':
            # HTML render for adding new notification message
            self.render("admin/notifications/add_message.html")

        elif action == 'msg_existing':
            # HTML render for editing existing messages
            self.render("admin/notifications/existing_messages.html")

        elif action == 'api_get_existing_messages':
            # Get all exiting notification messages
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT ENM.id AS msg_id, EN.event_name, EN.audience_name, ENM.subject, ENM.date_created, ENM.enabled, ENM.notification_id
                        FROM eg_notification_messages AS ENM
                        INNER JOIN eg_notifications AS EN ON EN.ID = ENM.notification_id
                        WHERE ENM.origin_wl_id=$1
                        ORDER BY ENM.ID;
                        '''
                    resp = await connection.fetch(q, self.eg_hosttable_prefix)
            data = [(_['msg_id'], _['event_name'], _['audience_name'], _['subject'], str(_['date_created']), _['enabled'], _['notification_id']) for _ in resp]
            self.write_api_response(data)

        elif action == 'api_get_notifications':
            # Get all the notifications defined
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_notifications ORDER BY ID;"
                    resp = await connection.fetch(q)
            data = [(_['id'], _['event_name'], _['audience_name'], _['allowed_shortcodes'], _['description'], _['enabled']) for _ in resp]
            self.write_api_response(data)

        elif action == 'api_get_msg_by_id':
            # Get single notification message using the message id
            msg_id = int(self.get_argument('msg_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_notification_messages WHERE ID=$1;"
                    resp = await connection.fetchrow(q, msg_id)
            data = {
                'msg_id': resp['id'],
                'subject': resp['subject'],
                'message': resp['message'],
                'json_design': resp['json_design'],
                'notification_id': resp['notification_id']
            }
            self.write_api_response(data)

        else:
            raise HTTPError(403, "Invalid Action")

    @privdomainauthenticated
    @userLevel5
    async def post(self):
        action = self.get_argument('action')

        if action == 'msg_add':
            data = escape.json_decode(self.request.body)
            subject = data['html_subject'].strip()
            message = data['html_message'].strip()
            json_design = data['json_design']
            notification_id = int(data['notification_id'])
            if not subject or not message:
                raise HTTPError(403, "Invalid Input")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_notification_messages(subject, message, json_design, notification_id, origin_wl_id) VALUES($1, $2, $3, $4, $5);"
                    await connection.execute(q, subject, message, json_design, notification_id, self.eg_hosttable_prefix)
            self.write_api_response(1)

        elif action == 'msg_edit':
            data = escape.json_decode(self.request.body)
            subject = data['html_subject'].strip()
            message = data['html_message'].strip()
            json_design = data['json_design']
            msg_id = int(data['msg_id'])
            if not subject or not message:
                raise HTTPError(403, "Invalid Input")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_notification_messages SET subject=$1, message=$2, json_design=$3 WHERE ID=$4 AND origin_wl_id=$5;"
                    await connection.execute(q, subject, message, json_design, msg_id, self.eg_hosttable_prefix)
            self.write_api_response(1)

        elif action == 'api_del_msg_by_id':
            msg_id = int(self.get_argument('msg_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_notification_messages WHERE ID=$1;"
                    await connection.execute(q, msg_id)
            return self.write_api_response(1)

        elif action == 'api_enable_msg_by_id':
            notification_id = int(self.get_argument('notification_id'))
            msg_id = int(self.get_argument('msg_id'))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_notification_messages SET enabled=FALSE WHERE notification_id=$1;"
                    await connection.execute(q, notification_id)
                    q = "UPDATE eg_notification_messages SET enabled=TRUE WHERE ID=$1;"
                    await connection.execute(q, msg_id)
            return self.write_api_response(1)

        elif action == 'api_test_msg_by_id':
            msg_id = int(self.get_argument('msg_id'))
            # Get 'event_name' & 'audience_name' as they are necessary to instantiate "Mail_Notification" class
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        SELECT EN.event_name, EN.audience_name, ENM.subject, ENM.date_created, ENM.enabled
                        FROM eg_notification_messages AS ENM
                        INNER JOIN eg_notifications AS EN ON EN.ID = ENM.notification_id
                        WHERE ENM.id=$1;
                        '''
                    msg = await connection.fetchrow(q, msg_id)
                    q = "SELECT user_email FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                    user_email = await connection.fetchval(q, self.current_user)
            # test mail DS strictly follows the ones as described in "Mail_Notification"
            test_mail = {
                'test_msg_id': msg_id,
                'send_to_name': self.current_user_name,
                'send_to_email': user_email
            }
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, msg['event_name'], msg['audience_name'], "", test_mail)
            return self.write_api_response(1)
        else:
            raise HTTPError(403, "Invalid Action")

#################################################
#################################################
# Create Taxonomy

'''
L1 & L2 should be kept admin authenticaed because, any name chamge at this level would also
require package name updates, which content team is not aware of.
'''
class TaxonomyCreateL1(BaseHandler):
    @privdomainauthenticated
    @contentTeam
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L1.html")

    @privdomainauthenticated
    @contentTeam
    async def post(self):
        L0_id = self.get_body_argument('L0')
        L1_name = self.get_body_argument('L1_name')

        # Checks
        if not L0_id.isdigit():
            return self.write("<h1>Invalid L0_id</h1>")
        # Conversion
        L0_id = int(L0_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=1;"
                count = await connection.fetchval(q, L1_name, L0_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L1_name: %s" % L1_name)
                if count > 0:
                    return self.write("<h1>L1_name '%s' already exists for L0_id: %s</h1>" % (L1_name, L0_id))
                # If unique then add
                q = "INSERT INTO eg_exams (exam_name, parent_id, level) VALUES ($1, $2, 1) RETURNING ID;"
                L1_id = await connection.fetchval(q, L1_name, L0_id)
                # When privileged client creates an L1, update all WL clients that have the parent L0 subscribed.
                # Because of the check defined by "privdomainauthenticated", explicitly its not getting checked again
                await privilegeClientL1L2L3L4Creation(connection, 1, L1_id, L0_id, include_priv_client=True)

                await trackL0L1L2AddUpdateOperation(connection, L1_id, self.current_user, 1, L1_name)

        self.redirect("/admin/taxonomy_home")


class TaxonomyCreateL2(BaseHandler):
    @privdomainauthenticated
    @contentTeam
    def get(self):
        self.render("admin/taxonomy/taxonomy_create_L2.html")

    @privdomainauthenticated
    @contentTeam
    async def post(self):
        L1_id = self.get_body_argument('L1')
        L2_name = self.get_body_argument('L2_name')

        # Checks
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        # Conversion
        L1_id = int(L1_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=2;"
                count = await connection.fetchval(q, L2_name, L1_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L2_name: %s" % L2_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L2_name, L1_id))
                # If unique then add
                q = "INSERT INTO eg_exams (exam_name, parent_id, level) VALUES ($1, $2, 2) RETURNING ID;"
                L2_id = await connection.fetchval(q, L2_name, L1_id)
                # When privileged client creates an L2, update all WL clients that have the parent L1 subscribed.
                # Because of the check defined by "privdomainauthenticated", explicitly its not getting checked again
                await privilegeClientL1L2L3L4Creation(connection, 2, L2_id, L1_id, include_priv_client=True)

                await trackL0L1L2AddUpdateOperation(connection, L2_id, self.current_user, 1, L2_name)
        self.redirect("/admin/taxonomy_home")


#################################################
#################################################
# Rename Taxonomy

'''
L1 & L2 should be kept admin authenticaed because, any name chamge at this level would also
require package name updates, which content team is not aware of.
'''
class TaxonomyRenameL1(BaseHandler):
    @privdomainauthenticated
    @contentTeam
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L1.html")

    @privdomainauthenticated
    @contentTeam
    async def post(self):
        L0_id = self.get_body_argument('L0')
        L1_id = self.get_body_argument('L1')
        L1_new_name = self.get_body_argument('L1_new_name')

        # Checks
        if not L0_id.isdigit():
            return self.write("<h1>Invalid L0_id</h1>")
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        # Conversion
        L0_id = int(L0_id)
        L1_id = int(L1_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=1;"
                count = await connection.fetchval(q, L1_new_name, L0_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L1_name: %s" % L1_new_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L1_new_name, L0_id))

                # Get old L1 Name
                q = "SELECT exam_name FROM eg_exams WHERE ID = $1;"
                L1_old_name = await connection.fetchval(q, L1_id)

                # If unique then add
                q = "UPDATE eg_exams SET exam_name=$1 WHERE ID=$2;"
                await connection.execute(q, L1_new_name, L1_id)

                await trackL0L1L2AddUpdateOperation(connection, L1_id, self.current_user, 2, L1_old_name, L1_new_name)
        self.redirect("/admin/taxonomy_rename/L1")


class TaxonomyRenameL2(BaseHandler):
    @privdomainauthenticated
    @contentTeam
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L2.html")

    @privdomainauthenticated
    @contentTeam
    async def post(self):
        L1_id = self.get_body_argument('L1')
        L2_id = self.get_body_argument('L2')
        L2_new_name = self.get_body_argument('L2_new_name')

        # Checks
        if not L1_id.isdigit():
            return self.write("<h1>Invalid L1_id</h1>")
        if not L2_id.isdigit():
            return self.write("<h1>Invalid L2_id</h1>")
        # Conversion
        L1_id = int(L1_id)
        L2_id = int(L2_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Uniqueness check
                q = "SELECT COUNT(1) FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=2;"
                count = await connection.fetchval(q, L2_new_name, L1_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for L2_name: %s" % L2_new_name)
                if count > 0:
                    return self.write("<h1>L2_name '%s' already exists for L1_id: %s</h1>" % (L2_new_name, L1_id))

                # Get old L2 Name
                q = "SELECT exam_name FROM eg_exams WHERE ID = $1;"
                L2_old_name = await connection.fetchval(q, L2_id)

                # If unique then add
                q = "UPDATE eg_exams SET exam_name=$1 WHERE ID=$2;"
                await connection.execute(q, L2_new_name, L2_id)

                await trackL0L1L2AddUpdateOperation(connection, L2_id, self.current_user, 2, L2_old_name, L2_new_name)
        self.redirect("/admin/taxonomy_rename/L2")


class TaxonomyRenameL5(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/taxonomy/taxonomy_rename_L5.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        L4_id = self.get_body_argument('L4')
        L5_id = self.get_body_argument('L5')
        L5_new_name = self.get_body_argument('L5_new_name')

        # Checks
        if not L4_id.isdigit():
            return self.write("<h1>Invalid L4_id</h1>")
        if not L5_id.isdigit():
            return self.write("<h1>Invalid L5_id</h1>")
        # Conversion
        L4_id = int(L4_id)
        L5_id = int(L5_id)

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT COUNT(1) FROM eg_tests WHERE test_name=$1 AND section_id=$2;"
                count = await connection.fetchval(q, L5_new_name, L4_id)
                self.settings['log'].info(" ## DB_CALL: Uniqueness check for test_name: %s" % L5_new_name)
                if count > 0:
                    return self.write("<h1>L5_name '%s' already exists for L4_id: %s</h1>" % (L5_new_name, L4_id))

                # If unique then update
                '''
                Again mentioning that the test_name which occurs inside 'qdata' is only meant for internal purpose only,
                ans should be preserved.
                Hence this update only modifies the name in the table column.
                '''
                q = "UPDATE eg_tests SET test_name=$1 WHERE ID=$2;"
                await connection.execute(q, L5_new_name, L5_id)
        self.redirect("/admin/taxonomy_rename/L5")


#################################################
#################################################
# Reorder Taxonomy

class TaxonomyReorder(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        if self.get_argument('L5', None) is not None:
            return self.render("admin/taxonomy/taxonomy_reorder_L5.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        # Ids is base64 encoded just so that the list of ids could be submitted by a normal "text" input form by POST request.
        key = self.get_argument('key')
        ids_encoded = urlsafe_b64decode(self.get_body_argument('ids').encode())
        ids = escape.json_decode(ids_encoded)
        data = [(i, int(self.get_body_argument(str(i)))) for i in ids]

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
               if key == 'L5':
                    for exid, popularity in data:
                        q = "UPDATE eg_test_meta SET popularity=$1 WHERE ID=$2;"
                        await connection.execute(q, popularity, exid)
        return self.redirect("/admin/taxonomy_home")


#################################################
#################################################
# Delete / Duplicate Taxonomy

class TaxonomyDeleteL3L4(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action')
        template_name = None

        if action == 'delete_l3':
            template_name = 'taxonomy_delete_L3.html'
        elif action == 'delete_l4':
            template_name = 'taxonomy_delete_L4.html'

        return self.render('admin/taxonomy/%s' % template_name)

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        async def deleteL5(pool, L5_ids, wl_clients):
            l4_id = 84169
            if os.getenv('HOME_URL') == 'https://stgtestseries.edugorilla.com':
                l4_id = 49860

            async with pool.acquire() as connection:
                # Delete the test traces for all whitelabel clients
                for wlc in wl_clients:
                    # Due to increases of max_locks_per_transaction with 64 bit that's why we add trasection for all client in different
                    async with connection.transaction():
                        q = "DELETE FROM eg_%s_ranker WHERE test_id = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_test_session WHERE test_id = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_user_report WHERE test_id = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_report_question WHERE test_id = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_classroom_assistance_open_tests WHERE ID = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_test_subscription WHERE ID = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_question_quality_check_tracking WHERE test_id = ANY($1::INT[]);" % wlc['id']
                        await connection.execute(q, L5_ids)
                        # Also delete from question insert edit analytics table (Currently its experimental and only exists for main table)
                        q = "DELETE FROM eg_%s_question_input_analytics WHERE test_id = ANY($1::INT[]);"  % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_question_question_pass_tracking WHERE test_id = ANY($1::INT[]);"  % wlc['id']
                        await connection.execute(q, L5_ids)
                        q = "DELETE FROM eg_%s_test_schedule_l5_map WHERE l5_id = ANY($1::INT[]);"  % wlc['id']
                        await connection.execute(q, L5_ids)

            async with pool.acquire() as connection:
                # Due to increases of max_locks_per_transaction with 64 bit that's why we add trasection for global tables trasection different
                async with connection.transaction():
                    # Delete from "eg_user_tracking_for_update_solution" (The creator of the table hasn't documented why was this created)
                    q = "DELETE FROM eg_user_tracking_for_update_solution WHERE test_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    # Delete entry from quiz table that might have been created
                    q = "DELETE FROM eg_generated_quiz_ids_data WHERE test_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "UPDATE eg_freshdesk_ticket_insight SET l5_id = NULL, l5_id_deleted = TRUE WHERE l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)

                    q = "DELETE FROM eg_temp_test_to_solve_passage_conflict WHERE ID = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_all_imports WHERE l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_global_question_tag_mapping WHERE l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_tracking_question_deletion WHERE l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_tracking_test_visibility_and_pricing_update WHERE l5_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "DELETE FROM eg_whitelabel_client_user_global_ranking WHERE test_id = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)

                    q = "UPDATE eg_test_meta SET visibility = 0 WHERE ID = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids)
                    q = "UPDATE eg_tests SET section_id = $2 WHERE ID = ANY($1::INT[]);"
                    await connection.execute(q, L5_ids, l4_id)

        async def deleteL4(pool, l4_ids, wl_clients):
            async with pool.acquire() as connection:
                q ="SELECT ARRAY_AGG(ID) FROM eg_tests WHERE section_id = ANY($1::INT[]);"
                L5_ids = await connection.fetchval(q, l4_ids)

            if L5_ids:
                await deleteL5(pool, L5_ids, wl_clients)

            async with pool.acquire() as connection:
                async with connection.transaction():
                    for wlc in wl_clients:
                        q = 'DELETE FROM eg_%s_section_subscription WHERE ID = ANY($1::INT[]);' % wlc['id']
                        await connection.execute(q, l4_ids)
                    q = 'DELETE FROM eg_sections WHERE ID = ANY($1::INT[]);'
                    await connection.execute(q, l4_ids)

        async def deleteL3(pool, l3_id, wl_clients):
            async with pool.acquire() as connection:
                q = '''
                    SELECT ARRAY_AGG(L5.ID) 
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    WHERE L3.ID= $1;
                    '''
                L5_ids = await connection.fetchval(q, l3_id)

            if L5_ids:
                await deleteL5(pool, L5_ids, wl_clients)

            async with pool.acquire() as connection:
                async with connection.transaction():
                    # STEP 1: Delete from package mapping
                    q = "DELETE FROM eg_l3_id_package_map WHERE l3_id = $1;"
                    await connection.execute(q, l3_id)

                    # STEP 2: Delete if L3 package existed
                    q = '''
                        SELECT EP.ID
                        FROM eg_exam_packages AS EP
                        INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
                        WHERE EP.level_applicable=3 AND EPMT.section_id = $1;
                        '''
                    packages = [_['id'] for _ in await connection.fetch(q, l3_id)]
                    if packages:
                        q = "DELETE FROM eg_examid_package_map_theoretical WHERE package_id = ANY($1::int[]);"
                        await connection.execute(q, packages)
                        q = "DELETE FROM eg_coupongroup_package_map WHERE package_id = ANY($1::int[]);"
                        await connection.execute(q, packages)
                        for wlc in wl_clients:
                            q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID = ANY($1::int[]);" % wlc['id']
                            await connection.execute(q, packages)
                        q = "DELETE FROM eg_exam_packages WHERE ID = ANY($1::int[]);"
                        await connection.execute(q, packages)

                    # STEP 3: Get all L4s of the L3
                    q = "SELECT ID FROM eg_sections WHERE level = 4 AND parent_id = $1;"
                    L4_ids = [_['id'] for _ in await connection.fetch(q, l3_id)]

                    # STEP 4: Delete L4s and L3 from section_subscription table
                    for wlc in wl_clients:
                        q = 'DELETE FROM eg_%s_section_subscription WHERE ID=ANY($1::int[]);' % wlc['id']
                        await connection.execute(q, L4_ids)

                        q = "DELETE FROM eg_%s_section_subscription WHERE ID = $1 AND level=3;" % wlc['id']
                        await connection.execute(q, l3_id)

                    # STEP 5: Delete if it existed reordering tracking in table
                    q = "DELETE FROM eg_tracking_exams_reordering WHERE section_id = $1;"
                    await connection.execute(q, l3_id)

                    # STEP 6: Delete L3 Tags from table
                    q = 'DELETE FROM eg_l3_tag_name_mapping WHERE l3_id=$1;'
                    await connection.execute(q, l3_id)

                    # STEP 7: Delete L4 from global table
                    q = 'DELETE FROM eg_sections WHERE ID=ANY($1::int[]);'
                    await connection.execute(q, L4_ids)

                    # STEP 9: Delete L3 from global table
                    q = "DELETE FROM eg_sections WHERE ID = $1 AND level=3;"
                    await connection.execute(q, l3_id)

        action = self.get_argument('action')
        # Fetch all the clients data
        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;'
            wl_clients = await connection.fetch(q)

        if action == 'delete_l3':
            async def slaveL3(pool, current_user, l3_id, eg_hosttable_prefix, wl_clients, current_user_name):
                ds_user_details = None
                async with pool.acquire() as connection:
                    q = '''
                        SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
                        FROM eg_sections AS L3
                        INNER JOIN eg_exams AS L2 ON L3.exam_id = L2.ID
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                        WHERE L3.ID = $1;
                        '''
                    l3_location = await connection.fetchrow(q, l3_id)

                try:
                    await deleteL3(pool, l3_id, wl_clients)
                    ds_user_details = {
                        'generic_mail_subject': "L3 Deletion Confirmation: L3 '%s' Successfully Removed" % l3_location['l3_name'],
                        'generic_mail_body': "Hello %s,<br>We are pleased to inform you that the L3 with location <b>%s > %s > %s > %s</b> has been successfully deleted." % (current_user_name, l3_location['l0_name'], l3_location['l1_name'], l3_location['l2_name'], l3_location['l3_name']),
                        'user_id': current_user
                    }

                except Exception as e:
                    requestHandlerErrorLogging(self, sys.exc_info())
                    ds_user_details = {
                        'generic_mail_subject': "Test Deletion Confirmation: L3 '%s' not deleted" % l3_location['l3_name'],
                        'generic_mail_body': "Hello %s,<br>We are inform you that the L3 with location <b>%s > %s > %s > %s</b> not deleted due to some Technical Issue. Please Contact with Tech Team." % (current_user_name, l3_location['l0_name'], l3_location['l1_name'], l3_location['l2_name'], l3_location['l3_name']),
                        'user_id': current_user
                    }
                finally:
                    await sendMailNotification(pool, eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_user_details)

            l3_id = int(self.get_body_argument('l3_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1) AS test_count
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS L5_meta ON L5.ID = L5_meta.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    WHERE L3.ID = $1 AND L5_meta.origin_wl_id != 1;
                    '''
                other_client_test_count = await connection.fetchval(q, l3_id)
            if other_client_test_count > 0:
                return self.write_api_response("", False, "%s tests exist in this L3 for other whitelabel clients." %(other_client_test_count))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EGBD.ID, EGBD.book_title, EGBD.book_subtitle 
                    FROM eg_book_details AS EGBD
                    INNER JOIN eg_book_data AS EBD ON EBD.book_id = EGBD.ID
                    INNER JOIN eg_tests AS L5 ON L5.ID = EBD.test_id
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    WHERE L3.ID = $1
                    GROUP BY EGBD.book_title, EGBD.book_subtitle, EGBD.ID
                    ORDER BY EGBD.book_title, EGBD.book_subtitle, EGBD.ID;
                    '''
                db_result_book_data = await connection.fetch(q, l3_id)
            if db_result_book_data:
                book_list = ['%s. Book Name:-"%s %s", Book Id:- %s\n' % (index, _['book_title'], _['book_subtitle'], _['id']) for index, _ in enumerate(db_result_book_data, start=1)]
                book_name_list = ''.join(book_list)
                return self.write_api_response("", False, "This L3 can't be deleted because some tests of this L3 are used in below books:\n%s" % book_name_list)

            asyncio.ensure_future(slaveL3(self.settings['pool'], self.current_user, l3_id, self.eg_hosttable_prefix, wl_clients, self.current_user_name))
            return self.write_api_response(1)

        elif action == 'delete_l4':
            async def slaveL4(pool, current_user, l4_id, eg_hosttable_prefix, wl_clients):
                ds_user_details = None
                async with pool.acquire() as connection:
                    q = '''
                        SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS l4_name
                        FROM eg_sections AS L4
                        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                        INNER JOIN eg_exams AS L2 ON L3.exam_id = L2.ID
                        INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                        INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                        WHERE L4.ID = $1;
                        '''
                    l4_location = await connection.fetchrow(q, l4_id)

                try:
                    await deleteL4(pool, [l4_id], wl_clients)
                    ds_user_details = {
                        'generic_mail_subject': "Section Deletion Confirmation: Section '%s' Successfully Removed" % l4_location['l4_name'],
                        'generic_mail_body': "We are pleased to inform you that the section with location <b>%s > %s > %s > %s > %s</b> has been successfully deleted." % (l4_location['l0_name'], l4_location['l1_name'], l4_location['l2_name'], l4_location['l3_name'], l4_location['l4_name']),
                        'user_id': current_user
                    }
                except Exception as e:
                    requestHandlerErrorLogging(self, sys.exc_info())
                    ds_user_details = {
                        'generic_mail_subject': "Test Deletion Confirmation: Section '%s' not deleted" % l4_location['l4_name'],
                        'generic_mail_body': "We are inform you that the section with location <b>%s > %s > %s > %s > %s</b> not deleted due to some Technical Issue. Please Contact with Tech Team." % (l4_location['l0_name'], l4_location['l1_name'], l4_location['l2_name'], l4_location['l3_name'], l4_location['l4_name']),
                        'user_id': current_user
                    }
                finally:
                    await sendMailNotification(pool, eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_user_details)

            l4_id = int(self.get_body_argument('l4_id'))
            origin_l4_id = int(self.get_body_argument('origin_l4_id', 0))

            if origin_l4_id:
                # If we get origin_l4_id variable from frontend, that indicates that this request is to transfer origin_l4_id's L5s to l4_id(L4).
                # origin_l4_id can only be availabe if user requested to delete a l4 and it had L5s owned by other clients.
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "UPDATE eg_tests SET section_id = $1 WHERE section_id = $2;"
                        await connection.execute(q, l4_id, origin_l4_id)
                        for wlc in wl_clients:
                            q = 'DELETE FROM eg_%s_section_subscription WHERE ID = $1;' % wlc['id']
                            await connection.execute(q, origin_l4_id)
                        q = 'DELETE FROM eg_sections WHERE ID = $1;'
                        await connection.execute(q, origin_l4_id)
                return self.write_api_response(1)

            else:
                # This code block will run on every fresh call for delete_l4 this block will delete the L4 if it had no L5s in it.
                # Otherwise it will send messsage/error and data accordingly to frontend.
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT COUNT(1) AS test_count
                        FROM eg_tests AS L5
                        INNER JOIN eg_test_meta AS L5_meta ON L5.ID = L5_meta.ID
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        WHERE  L4.ID = $1 AND L5_meta.origin_wl_id != 1;
                        '''
                    other_client_tests = await connection.fetchval(q, l4_id)

                if other_client_tests > 0:
                    # Here we are sending response status as True so that we can differentiate this from other return blocks. "relocate_l5" data will be checked in frontend.
                    # "relocate_l5" in data will initiate the process to allow user to relocate the L4's L5 to other L4.
                    return self.write_api_response(data="relocate_l5", msg="%s test exist in this L4 for other clients. Please choose a L4 in next step to transfer all L5s from this L4!" % (other_client_tests))

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT EGBD.book_title, EGBD.book_subtitle 
                        FROM eg_book_details AS EGBD
                        INNER JOIN eg_book_data AS EBD ON EBD.book_id = EGBD.ID
                        INNER JOIN eg_tests AS L5 ON L5.ID = EBD.test_id
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        WHERE L4.ID = $1
                        GROUP BY EGBD.book_title, EGBD.book_subtitle
                        ORDER BY EGBD.book_title, EGBD.book_subtitle;;
                        '''
                    db_result_book_data = await connection.fetch(q, l4_id)
                if db_result_book_data:
                    book_list = ['"%s %s"' % (_['book_title'], _['book_subtitle']) for _ in db_result_book_data]
                    book_name_list = ', '.join(book_list)
                    return self.write_api_response("", False, "The L4 can't be deleted because this L4 is used in %s book" % book_name_list)

                asyncio.ensure_future(slaveL4(self.settings['pool'], self.current_user, l4_id, self.eg_hosttable_prefix, wl_clients))
                return self.write_api_response(1)


#################################################
#################################################
# Add Language to L5

class AddLanguageToL5(BaseHandler):
    @privdomainauthenticated
    @techManager
    async def get(self):
        return self.render('admin/taxonomy/add_language_L5.html')
    
    @privdomainauthenticated
    @techManager
    async def post(self):
        l5_id = self.get_body_argument('L5')
        target_lang_code = self.get_body_argument('lang_code')

        # Checks
        if not l5_id.isdigit():
            return self.write_api_response('', False, "Invalid L5 ID")
        if not target_lang_code.isdigit():
            return self.write_api_response('', False, "Invalid Language Code")
        # Conversion
        l5_id = int(l5_id)

        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT ET.ID, ET.test_name, ET.qdata, ET.answer, ET.sol_passage, ET.sect_data, ET.duration, ET.section_id, ETM.lang_supported, ETM.origin_wl_id
                FROM eg_tests AS ET
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                WHERE ET.ID = $1;
                '''
            db_result_test_data = await connection.fetchrow(q, l5_id)
        
        if not db_result_test_data:
            return self.write_api_response('', False, 'L5 not found! l5_id: %s' % (l5_id))
        
        origin_wl_id = db_result_test_data['origin_wl_id']
        lang_supported = escape.json_decode(db_result_test_data['lang_supported'])

        if target_lang_code in lang_supported:
            return self.write_api_response('', False, 'This test already supports the selected Language')

        lang_supported.append(target_lang_code)
        source_lang_code = lang_supported[0]

        qdata = escape.json_decode(db_result_test_data['qdata'])
        answers = escape.json_decode(db_result_test_data['answer'])

        sol_passage = dict()
        if db_result_test_data['sol_passage']:
            sol_passage = escape.json_decode(db_result_test_data['sol_passage'])
            # Duplicate solution passage level data
            for sec_id in sol_passage:
                for spid in sol_passage[sec_id]:
                    sol_passage[sec_id][spid][target_lang_code] = sol_passage[sec_id][spid][source_lang_code]
            
        for sec_node in qdata['sec_details']:
            # Duplicate section name
            sec_node['sec_name'][target_lang_code] = sec_node['sec_name'][source_lang_code]

            # Duplicate passage level data
            if 'passages' in sec_node:
                for pid in sec_node['passages']:
                    sec_node['passages'][pid][target_lang_code] = sec_node['passages'][pid][source_lang_code]

            # Duplicate question level data
            for que_node in sec_node['sec_questions']:
                # Duplicate question
                existing_que = que_node['que'][source_lang_code]
                que_node['que'][target_lang_code] = existing_que
                # Duplicate answer
                existing_ans = answers[sec_node['sec_id']][que_node['qid']][source_lang_code]
                answers[sec_node['sec_id']][que_node['qid']][target_lang_code] = existing_ans

        qdata = escape.json_encode(qdata)
        answers = escape.json_encode(answers)

        lang_supported = list(lang_supported)
        lang_supported.sort()
        lang_supported = escape.json_encode(lang_supported)
        sol_passage = escape.json_encode(sol_passage) if sol_passage else None
        
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET qdata = $1, answer = $2, sol_passage = $3 WHERE ID = $4;"
                await connection.execute(q, qdata, answers, sol_passage, l5_id)
                q = "UPDATE eg_test_meta SET lang_supported = $1 WHERE ID = $2;"
                await connection.execute(q, lang_supported, l5_id)
                q = "UPDATE eg_%s_question_quality_check_tracking SET force_recheck = TRUE WHERE test_id = $1;" % origin_wl_id
                await connection.execute(q, l5_id)

        return self.write_api_response('', True, 'Language successfully added')

class TaxonomyDeleteL5(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        if str(self.eg_hosttable_prefix) != os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'):
            return self.write('<h1>Allowed for PRIVILEDGED CLIENT only</h1>')
        return self.render('admin/taxonomy/taxonomy_delete_L5.html')

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        async def slave(pool, current_user, L5_id, eg_hosttable_prefix):
            ds_user_details = None
            try:
                async with pool.acquire() as connection:
                    # Delete the test traces for all whitelabel clients
                    wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
                    for wlc in wl_clients:
                        # Due to increases of max_locks_per_transaction with 64 bit that's why we add trasection for all client in different
                        async with connection.transaction():
                            q = "DELETE FROM eg_%s_ranker WHERE test_id = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_test_session WHERE test_id = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_user_report WHERE test_id = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_report_question WHERE test_id = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_classroom_assistance_open_tests WHERE ID = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_test_subscription WHERE ID = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_question_quality_check_tracking WHERE test_id = $1;" % wlc['id']
                            await connection.execute(q, L5_id)
                            # Also delete from question insert edit analytics table (Currently its experimental and only exists for main table)
                            q = "DELETE FROM eg_%s_question_input_analytics WHERE test_id = $1;"  % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_question_question_pass_tracking WHERE test_id = $1;"  % wlc['id']
                            await connection.execute(q, L5_id)
                            q = "DELETE FROM eg_%s_test_schedule_l5_map WHERE l5_id = $1;"  % wlc['id']
                            await connection.execute(q, L5_id)

                    # Due to increases of max_locks_per_transaction with 64 bit that's why we add trasection for global tables trasection different
                    async with connection.transaction():
                        # Delete from "eg_user_tracking_for_update_solution" (The creator of the table hasn't documented why was this created)
                        q = "DELETE FROM eg_user_tracking_for_update_solution WHERE test_id = $1;"
                        await connection.execute(q, L5_id)
                        # Delete entry from quiz table that might have been created
                        q = "DELETE FROM eg_generated_quiz_ids_data WHERE test_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "UPDATE eg_freshdesk_ticket_insight SET l5_id = NULL, l5_id_deleted = TRUE WHERE l5_id = $1;"
                        await connection.execute(q, L5_id)

                        q = "DELETE FROM eg_temp_test_to_solve_passage_conflict WHERE ID = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_all_imports WHERE l5_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_dtc_question_origin_source WHERE dest_l5_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_global_question_tag_mapping WHERE l5_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_tracking_question_deletion WHERE l5_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_tracking_test_visibility_and_pricing_update WHERE l5_id = $1;"
                        await connection.execute(q, L5_id)
                        q = "DELETE FROM eg_whitelabel_client_user_global_ranking WHERE test_id = $1;"
                        await connection.execute(q, L5_id)

                        q = "UPDATE eg_test_meta SET visibility = 0 WHERE ID = $1;"
                        await connection.execute(q, L5_id)
                        q = "UPDATE eg_tests SET section_id = 84169 WHERE ID = $1;"
                        await connection.execute(q, L5_id)

                ds_user_details = {
                    'generic_mail_subject': "Test Deletion Confirmation: Test ID %s Successfully Removed" % L5_id,
                    'generic_mail_body': "We are pleased to inform you that the test with ID %s has been successfully deleted from our portal." % L5_id,
                    'user_id': current_user
                }
            except Exception as e:
                requestHandlerErrorLogging(self, sys.exc_info())
                ds_user_details = {
                    'generic_mail_subject': "Test Deletion Confirmation: Test ID %s not deleted" % L5_id,
                    'generic_mail_body': "We are inform you that the test with ID %s not deleted due to some Technical Issue. Please Contact with Tech Team." % L5_id,
                    'user_id': current_user
                }
            finally:
                await sendMailNotification(pool, eg_hosttable_prefix, "GENERIC_MAIL", "USER", ds_user_details)

        if str(self.eg_hosttable_prefix) != os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'):
            return self.write('<h1>Allowed for PRIVILEDGED CLIENT only</h1>')

        L5_id = int(self.get_body_argument('L5'))
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT EGBD.book_title, EGBD.book_subtitle 
                FROM eg_book_details AS EGBD
                INNER JOIN eg_book_data AS EGB ON EGB.book_id = EGBD.ID 
                WHERE EGB.test_id = $1;
                '''
            db_result_book_data = await connection.fetch(q, L5_id)
        if db_result_book_data:
            book_list = ['"%s %s"' % (_['book_title'], _['book_subtitle']) for _ in db_result_book_data]
            book_name_list = ', '.join(book_list)
            return self.write("<h4>The test can't be deleted because this test is used in %s book</h4>" % book_name_list)

        asyncio.ensure_future(slave(self.settings['pool'], self.current_user, L5_id, self.eg_hosttable_prefix))
        return self.redirect('/admin/taxonomy_delete/L5')


class TaxonomyRelocate(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        return self.render('admin/taxonomy/taxonomy_relocate_L5.html')

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        data = escape.json_decode(self.request.body)
        source_l5_id = int(data['source_l5_id'])
        destination_l4_id = int(data['destination_l4_id'])

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Ensure that no test with same name exists in destination
                q = '''
                    SELECT COUNT(1)
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID
                    WHERE ET.test_name IN (SELECT test_name FROM eg_tests WHERE ID=$1)
                    AND ET.section_id=$2 AND ETM.origin_wl_id=$3;
                    '''
                if await connection.fetchval(q, source_l5_id, destination_l4_id, self.eg_hosttable_prefix):
                    return self.write_api_response("", False, "<h1>A test already exists with the same name</h1>")

                q = "UPDATE eg_tests SET section_id = $1 WHERE ID=$2"
                await connection.execute(q, destination_l4_id, source_l5_id)

        return self.write_api_response(1)


class TaxonomyDuplicate(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        level = self.get_argument('level')
        if level == '3':
            return self.render('admin/taxonomy/taxonomy_duplicate_L3.html')
        elif level == '5':
            return self.render('admin/taxonomy/taxonomy_duplicate_L5.html')
        else:
            self.write('<h1>Invalid Level</h1>')

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        level = self.get_argument('level')
        if level == '3':
            #############################################################
            data = escape.json_decode(self.request.body)
            source_l3_id = int(data['source_l3_id'])
            destination_l2_id = int(data['destination_l2_id'])
            #############################################################
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Ensure that no L3 with same name exists in destination
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_sections
                        WHERE section_name IN (SELECT section_name FROM eg_sections WHERE ID=$1)
                        AND exam_id=$2 AND origin_wl_id=$3 AND level=3;
                        '''
                    if await connection.fetchval(q, source_l3_id, destination_l2_id, self.eg_hosttable_prefix):
                        return self.write_api_response("", False, "<h1>L3 already exists with the same name</h1>")

                    # Duplicate L3
                    q = '''
                        INSERT INTO eg_sections(section_name, exam_id, popularity, level, origin_wl_id)
                            SELECT section_name, $1, popularity, level, origin_wl_id
                            FROM eg_sections WHERE ID=$2
                        RETURNING ID;
                        '''
                    new_l3_id = await connection.fetchval(q, destination_l2_id, source_l3_id)

                    q = '''
                        INSERT INTO eg_l3_tag_name_mapping(l3_id, l3_tag_id, question_tags) 
                            SELECT $1, l3_tag_id, question_tags
                            FROM eg_l3_tag_name_mapping WHERE l3_id = $2;
                        '''
                    await connection.execute(q, new_l3_id, source_l3_id)

                    # Auto-subscribe all WL Clients with new L3
                    await privilegeClientL1L2L3L4Creation(connection, 3, new_l3_id, destination_l2_id, include_priv_client=True)
                    # Duplicate all L4's owned by current WL_ID in that L3, into newly created L3.
                    q = "SELECT ID FROM eg_sections WHERE parent_id=$1 AND origin_wl_id=$2 AND level=4;"
                    for L4 in await connection.fetch(q, source_l3_id, self.eg_hosttable_prefix):
                        q = '''
                            INSERT INTO eg_sections(section_name, parent_id, exam_id, popularity, level, origin_wl_id)
                                SELECT section_name, $1, $2, popularity, level, origin_wl_id
                                FROM eg_sections WHERE ID=$3
                            RETURNING ID;
                            '''
                        new_l4_id = await connection.fetchval(q, new_l3_id, destination_l2_id, L4['id'])
                        # Auto-subscribe all WL Clients with new L4
                        await privilegeClientL1L2L3L4Creation(connection, 4, new_l4_id, new_l3_id, include_priv_client=True)
                        q = '''
                            SELECT ET.ID FROM eg_tests AS ET
                            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                            WHERE ET.section_id=$1 AND ETM.origin_wl_id=$2;
                            '''
                        for L5 in await connection.fetch(q, L4['id'], self.eg_hosttable_prefix):
                            await duplicateL5Data(connection, self.eg_hosttable_prefix, L5['id'], new_l4_id)
                    return self.write_api_response(1)

        elif level == '5':
            #############################################################
            data = escape.json_decode(self.request.body)
            source_l5_id = int(data['source_l5_id'])
            destination_l4_id = int(data['destination_l4_id'])
            #############################################################
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Ensure that no test with same name exists in destination
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_tests AS ET
                        INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID
                        WHERE ET.test_name IN (SELECT test_name FROM eg_tests WHERE ID=$1)
                        AND ET.section_id=$2 AND ETM.origin_wl_id=$3;
                        '''
                    if await connection.fetchval(q, source_l5_id, destination_l4_id, self.eg_hosttable_prefix):
                        return self.write_api_response("", False, "<h1>A test already exists with the same name</h1>")
                    await duplicateL5Data(connection, self.eg_hosttable_prefix, source_l5_id, destination_l4_id)
            return self.write_api_response(1)

    async def put(self):
        data = escape.json_decode(self.request.body)
        source_l5_id = int(data['source_l5_id'])
        destination_l4_id = int(data['destination_l4_id'])
        l5_marking_data = data.get('l5_marking_data', None)
        secret_key = data.get('secret_key', '')
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = 'duplicate_current_affairs_secret_key';"
            duplicate_current_affairs_secret_key = await connection.fetchval(q)
            if secret_key == duplicate_current_affairs_secret_key:
                l5_id = await duplicateL5Data(connection, self.eg_hosttable_prefix, source_l5_id, destination_l4_id, l5_marking_data=l5_marking_data)
                return self.write_api_response(l5_id)
            else:
                return self.write_api_response('', False, "Invalid Secret key")
                

#################################################
#################################################
# Coupons

class CouponsHome(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    def get(self):
        self.render("admin/coupons_home.html")

class CouponsGroupCheck(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_coupon_groups;"
                groups = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Checking coupon groups in eg_coupon_groups")
        _groups = []
        for group in groups:
            _groups.append({
                'id': group['id'],
                'group_name' : group['group_name'],
                'group_code' : group['group_code'],
                'date_created' : datetime.strftime(group['date_created'], "%d %b %Y %I:%M:%S %p"),
                'description' : group['description']
            })
        self.render("admin/coupons/coupon_groups.html", groups=_groups)


class CouponCheckBySerialRange(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        self.render("admin/coupons/coupons_status.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        serial_start = self.get_body_argument('serial_start')
        serial_end = self.get_body_argument('serial_end')

        # Check 1
        if not serial_start.isdigit() or not serial_end.isdigit():
            return self.write_api_response("", False, "Invalid Serial values")

        serial_start, serial_end = int(serial_start), int(serial_end)
        # Check 2
        if serial_start > serial_end:
            return self.write_api_response("", False, "Start ID cannot be more than End ID")
        if serial_end - serial_start > 200:
            return self.write_api_response("", False, "More than 200 coupons cannot be requested")

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT * FROM eg_1_coupons WHERE local_id >= $1 AND local_id <= $2 ORDER BY local_id;"
            result = await connection.fetch(q, serial_start, serial_end)
        if len(result) == 0:
            return self.write_api_response("", False, "No coupon in this serial id range")

        response_ds, coupon_codes_allowed = [], serial_end == serial_start
        for res in result:
            response_ds.append([res['local_id'], res['activation_count'] >= res['total_issueable']])
            if coupon_codes_allowed:
                response_ds[-1].append(res['coupon_code'])
        self.write_api_response(response_ds)


class GenericHandler(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action')
        call_type = self.get_argument('call_type', 'render')
        if action == "toggle_more_tests_coming":
            if call_type == 'render':
                # Page render
                self.render("admin/toggle_more_tests_coming.html")
            else:
                # Ajax call
                l2_id = int(self.get_argument('l2_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ID, section_name, more_tests_coming
                        FROM eg_sections
                        WHERE exam_id=$1 AND origin_wl_id=$2 AND level=3
                        ORDER BY popularity, ID;
                        '''
                    l3s = await connection.fetch(q, l2_id, self.eg_hosttable_prefix)
                    l3s = await connection.fetch(q, l2_id, 1)
                data = [[_['id'], _['section_name'], _['more_tests_coming']] for _ in l3s]
                self.write_api_response(data)
        elif action == 'force_update_app' and call_type == 'render':
            self.render("admin/force_update_app.html")

        elif action == 'allow_screen_recording':
            return self.render("admin/allow_screen_recording.html")
        elif action == 'live_class_clients_feedback':
            return self.render("admin/get_live_class_clients_feedback.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        action = self.get_argument('action')

        if action == "toggle_more_tests_coming":
            all_l3_ids = escape.json_decode(self.get_body_argument('all_l3_ids'))
            enabled_l3_ids = {int(_) for _ in self.get_body_arguments("enables_l3_ids")}
            disabled_l3_ids = list(filter(lambda x: x not in enabled_l3_ids, all_l3_ids))
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Enable the selected ones
                    q = "UPDATE eg_sections SET more_tests_coming=true WHERE ID = ANY($1::int[]);"
                    await connection.execute(q, enabled_l3_ids)
                    # Disable the non-selected ones
                    q = "UPDATE eg_sections SET more_tests_coming=false WHERE ID = ANY($1::int[]);"
                    await connection.execute(q, disabled_l3_ids)
            self.redirect(self.request.uri)

        elif action == 'force_update_app':
            form_data_json = escape.json_decode(self.get_body_argument('data'))
            
            async with self.settings['pool'].acquire() as connection:
                # Fetch ID to check if the package already exists
                q = '''
                    SELECT ID
                    FROM eg_android_app_packages
                    WHERE package_name = $1;
                    '''
                app_package_id = await connection.fetchval(q, form_data_json['package_name'])

                if not app_package_id:
                    # Return error if the package doesn't exist
                    return self.write_api_response('', False, 'Invalid Android Package Name')
                
                # Insert form data into 'eg_android_force_update_version_detail'
                async with connection.transaction():
                    # Update version details
                    q = '''
                        INSERT INTO eg_android_force_update_version_detail (version_code, version_name, version_feature)
                        VALUES ($1, $2, $3)
                        RETURNING ID;
                        '''
                    force_update_version_id = await connection.fetchval(q, form_data_json['version_code'], form_data_json['version_name'], escape.json_encode(form_data_json['version_feature']))

                    # Update 'force_update_version_id' in 'eg_android_app_packages'
                    q = '''
                        UPDATE eg_android_app_packages 
                        SET force_update_version_id = $1
                        WHERE package_name = $2;
                        '''
                    await connection.execute(q, force_update_version_id, form_data_json['package_name'])
                    
            return self.write_api_response('', True, 'App Added Successfully for Force Updation')

        elif action == 'allow_screen_recording':
            wl_client_id = int(self.get_body_argument('wl_client_id'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            screen_capture_time_in_seconds = '1800'                                         # Screen capture time is 30 minutes

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EUFTM.fcm_token AS user_fcm_token, EFPISKM.server_key AS fcm_server_key 
                    FROM eg_%s_users AS EU
                    LEFT JOIN eg_%s_user_fcm_token_mapping AS EUFTM ON EU.ID = EUFTM.user_id
                    LEFT JOIN eg_fcm_project_id_server_key_mapping AS EFPISKM ON EUFTM.fcm_project_id = EFPISKM.fcm_project_id
                    WHERE EU.user_email = $1;
                    ''' % (wl_client_id, wl_client_id)
                db_result_fcm_server_key_and_token = await connection.fetchrow(q, user_email)

            if db_result_fcm_server_key_and_token:
                if not db_result_fcm_server_key_and_token['user_fcm_token'] or not db_result_fcm_server_key_and_token['fcm_server_key']:
                    return self.write_api_response('', False, 'FCM token or FCM server key not exist!')

                # Decide whether to use old server key or new server key based on whether we can successfully decode the server key or not
                old_server_key = True
                try:
                    fcm_server_key_json = escape.json_decode(db_result_fcm_server_key_and_token['fcm_server_key'])
                    old_server_key = False
                except ValueError:
                    old_server_key = True

                if old_server_key:
                    fcm_send_url = "https://fcm.googleapis.com/fcm/send"
                    async with aiohttp.ClientSession() as session:
                        headers = {
                            'Authorization': "key=%s" % db_result_fcm_server_key_and_token['fcm_server_key'],
                        }
                        body = {
                            "to": db_result_fcm_server_key_and_token['user_fcm_token'],
                            "data": {
                                "eg_notif_type": "eg_x",
                                "eg_activity_code": "3",
                                "screen_capture_seconds": screen_capture_time_in_seconds
                            }
                        }
                        response = await session.post(fcm_send_url, headers=headers, json=body)
                        response_json = await response.json()
                elif not old_server_key:
                    scopes = ["https://www.googleapis.com/auth/firebase.messaging"]
                    fcm_send_url = "https://fcm.googleapis.com/v1/projects/%s/messages:send" % fcm_server_key_json['project_id']
                    async with aiohttp.ClientSession() as session:
                        headers = {
                            'Authorization': 'Bearer ' + get_fcm_oauth_access_token(fcm_server_key_json, scopes),
                            'Content-Type': 'application/json'
                        }
                        body = {
                            "message": {
                                "token": db_result_fcm_server_key_and_token['user_fcm_token'],
                                "data": {
                                    # This parameter decides a new set of event completely independent of any old architecture and its baggage.
                                    "eg_notif_type": "eg_x",
                                    # This is the code of activity (we are keeping codes instead of actual activity name in order to keep payload size less)
                                    "eg_activity_code": "3"
                                }
                            }
                        }
                        response = await session.post(fcm_send_url, headers=headers, json=body)
                        response_json = await response.json()
                if response.status == 200:
                    if old_server_key:
                        if 'success' in response_json:
                            return self.write_api_response('', True, 'Screen recording permission granted for 30 minutes!')
                        else:
                            return self.write_api_response('', False, 'FCM: %s!' % response_json['results'][0]["error"])
                    elif not old_server_key:
                        if 'name' in response_json:
                            return self.write_api_response('', True, 'Screen recording permission granted for 30 minutes!')
                        else:
                            return self.write_api_response('', False, 'FCM: %s!' % response_json['error']['message'])
                else:
                    return self.write_api_response('', False, 'Something went wrong! Please try again!')
            else:
                return self.write_api_response('', False, "Invalid email-id!")
            
        elif action == 'get_live_class_clients_feedback':
            from_date = datetime.strptime(self.get_body_argument('from_date'), "%Y-%m-%d %H:%M:%S %z")
            to_date = datetime.strptime(self.get_body_argument('to_date'), "%Y-%m-%d %H:%M:%S %z")
            live_class_client_feedbacks = []

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT WC.domain, WC.ID AS client_id, SLC.client_feedback, SLC.scheduler_user_id, SLC.ID AS live_class_id, SLC.lecture_name, SLC.meeting_scheduled_date::TEXT
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_whitelabel_clients AS WC ON WC.ID = LCC.origin_wl_id
                    WHERE SLC.meeting_scheduled_date BETWEEN $1 AND $2
                    ORDER BY SLC.meeting_scheduled_date DESC;
                    '''
                db_result_live_class_client_feedback = await connection.fetch(q, from_date, to_date)
                for client_feedbacks in db_result_live_class_client_feedback:
                    if client_feedbacks['client_feedback']:
                        feedback_data = escape.json_decode(client_feedbacks['client_feedback'])
                        q = '''
                            SELECT user_email, user_phone
                            FROM eg_%s_users
                            WHERE ID = $1;
                            ''' % client_feedbacks['client_id']
                        db_result_scheduler_data = await connection.fetchrow(q, client_feedbacks['scheduler_user_id'])
                        live_class_client_feedbacks.append([client_feedbacks['live_class_id'], client_feedbacks['lecture_name'], client_feedbacks['domain'], db_result_scheduler_data['user_phone'] if db_result_scheduler_data else "-", db_result_scheduler_data['user_email'] if db_result_scheduler_data else "-", client_feedbacks['meeting_scheduled_date'], feedback_data['rating'], feedback_data.get("feedback", "-"), feedback_data.get("investigation", "-")])

            return self.write_api_response(live_class_client_feedbacks)
        
        elif action == "add_live_class_feedback_investigation":
            live_class_id = int(self.get_body_argument('live_class_id'))
            investigation = self.get_body_argument("investigation")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT client_feedback
                    FROM eg_zoom_scheduled_live_classes
                    WHERE ID = $1;
                    '''
                live_class_client_feedback = await connection.fetchval(q, live_class_id)
                live_class_client_feedback = escape.json_decode(live_class_client_feedback)
                live_class_client_feedback['investigation'] = investigation
                async with connection.transaction():
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes
                        SET client_feedback = $1
                        WHERE ID = $2;
                        '''
                    await connection.execute(q, escape.json_encode(live_class_client_feedback), live_class_id)
            return self.write_api_response(1)
        
        elif action == "get_live_class_feedback_graph_data":
            from_date = datetime.strptime(self.get_body_argument('from_date'), "%Y-%m-%d %H:%M:%S %z")
            to_date = datetime.strptime(self.get_body_argument('to_date'), "%Y-%m-%d %H:%M:%S %z")
            date_unit = getDateUnitUsingDaysgap(None, [from_date, to_date])
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT date_trunc('%s', meeting_scheduled_date at time zone '-05:30')::TEXT AS truncated_date, ARRAY_AGG((client_feedback::JSON ->> 'rating')::INT) AS ratings, COUNT(1)
                    FROM eg_zoom_scheduled_live_classes
                    WHERE client_feedback IS NOT NULL AND meeting_scheduled_date BETWEEN $1 AND $2
                    GROUP BY truncated_date 
                    ORDER BY truncated_date;
                    ''' % date_unit
                db_results = await connection.fetch(q, from_date, to_date)
            response_ds = {
                'data': [(res['truncated_date'], res['ratings'], res['count']) for res in db_results],
                'date_unit': date_unit,
            }
            return self.write_api_response(response_ds)
#################################################
#################################################


class UpdateAjaxL0(BaseHandler):
    @userAccessByRole
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT EE.ID, COALESCE(EES.exam_name, EE.exam_name) AS exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    WHERE EE.level=0
                    ORDER BY EES.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL0 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL1(BaseHandler):
    @userAccessByRole
    async def get(self):
        L0_id = self.get_argument('L0_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT EE.ID, COALESCE(EES.exam_name, EE.exam_name) AS exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    WHERE EE.parent_id=$1 AND EE.level=1
                    ORDER BY EES.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, int(L0_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL1 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL2(BaseHandler):
    @userAccessByRole
    async def get(self):
        L1_id = self.get_argument('L1_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT EE.ID, COALESCE(EES.exam_name, EE.exam_name) AS exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                    WHERE EE.parent_id=$1 AND EE.level=2
                    ORDER BY EES.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, int(L1_id))
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL3(BaseHandler):
    @userLevel8
    async def get(self):
        L2_id = self.get_argument('L2_id')
        allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # For below query level is important
                # Show all the names by EduGorilla and current WL_Client
                q = '''
                    SELECT ES.ID, COALESCE(ESS.section_name, ES.section_name) AS section_name
                    FROM eg_sections AS ES
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                    WHERE ES.exam_id=$1 AND ES.level=3 AND ES.origin_wl_id = ANY($2::int[])
                    ORDER BY ESS.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, int(L2_id), allowed_origin_wl_ids)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL4(BaseHandler):
    @userLevel8
    async def get(self):
        L3_id = self.get_argument('L3_id')
        allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # For below query, level is not important
                # Show all the names by EduGorilla and current WL_Client
                q = '''
                    SELECT ES.ID, COALESCE(ESS.section_name, ES.section_name) AS section_name
                    FROM eg_sections AS ES
                    INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                    WHERE ES.parent_id=$1 AND ES.origin_wl_id = ANY($2::int[])
                    ORDER BY ESS.popularity;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetch(q, int(L3_id), allowed_origin_wl_ids)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        data = [(x['id'], x['section_name']) for x in res]
        self.write(escape.json_encode(data))


class UpdateAjaxL5(BaseHandler):
    @userLevel8
    async def get(self):
        L4_id = int(self.get_argument('L4_id'))
        headers = self.request.headers
        requested_page = headers['Referer'].split("/")[-1] if 'Referer' in headers else ''    # Using to check from which page data is requested

        allowed_origin_ids = [self.eg_hosttable_prefix]
        async with self.settings['pool'].acquire() as connection:
            optional_q = list()

            if requested_page == "dynamic_test_creation" and self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                ft_dynamic_test_creation = await connection.fetchval(q, 'ft_dynamic_test_creation', self.eg_hosttable_prefix)
                if ft_dynamic_test_creation:
                    allowed_origin_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
                    
                    if self.settings['whitelabel_priviledge_client_id'] != self.eg_hosttable_prefix:
                        # If test has unpublished then we are not allowing those test to non priviledged client.
                        q = 'ETM.visibility = 9'
                        optional_q.append(q)

            # If optional_q is None, add a query for tests with visibility 0
            if not optional_q:
                q = 'ETM.visibility != 0'
                optional_q.append(q)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            q = '''
                SELECT L5.ID, COALESCE(LL5.test_name, L5.test_name) AS test_name
                FROM eg_tests AS L5
                LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                WHERE L5.section_id = $1 AND ETM.origin_wl_id = ANY($2::INT[]) %s
                ORDER BY ETM.popularity;
                ''' % (self.eg_hosttable_prefix, mod_optional_q)
            db_result_l5_data = await connection.fetch(q, L4_id, allowed_origin_ids)
            self.settings['log'].info(" ## DB_CALL: Admin Page UpdateL2 ajax.")
        response_ds = [(_['id'], _['test_name']) for _ in db_result_l5_data]
        self.write(escape.json_encode(response_ds))


class UpdateAjaxL5_Section(BaseHandler):
    @userLevel8
    async def get(self):
        '''
        Get all the sections present in the test with their ID and names in all languages
        '''
        L5_id = self.get_argument('L5_id')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT ET.qdata
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ET.ID=$1 AND ETM.origin_wl_id=$2;
                    '''
                qdata = await connection.fetchval(q, int(L5_id), self.eg_hosttable_prefix)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateAjaxL5_Section ajax for L5_id: %s" % L5_id)
        if qdata:
            qdata = escape.json_decode(qdata)
            sec_id_name_mapping = []
            for sec in qdata['sec_details']:
                sec_val = [sec['sec_id']] + [value for value in sec['sec_name'].values()]
                sec_id_name_mapping.append(tuple(sec_val))

            self.write(escape.json_encode(sec_id_name_mapping))


class UpdateAjaxL5_SectionMarks(BaseHandler):
    @userLevel8
    async def get(self):
        '''
        Get the marking data for a section and language supported by the test
        '''
        L5_id = int(self.get_argument('L5_id'))
        L5_Section = self.get_argument('L5_Section')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                '''
                When question topics are added at an L2, then adding it to a question is mandatory as per the current front-end logic.
                This design is good for us because we want every added question to be topic tagged for maximal organization. However enforcing the same
                for a whitelabel client is not good, when they need flexibility. Until that feature is developed, we are sending the topic data only for us.
                Therefore for empty cases, the front-end will automatically hide the topic tagging option and its manadtory nature will be supressed.
                '''
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    q = '''
                        SELECT EGQT.ID, EGQT.tag_name
                        FROM eg_global_question_tags AS EGQT
                        INNER JOIN eg_l2_id_global_question_tags_mapping AS QTM ON QTM.que_tag_id = EGQT.ID
                        INNER JOIN eg_sections AS L4 ON L4.exam_id = QTM.l2_id
                        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                        WHERE L5.ID = $1
                        ORDER BY EGQT.tag_name;
                        '''
                    db_result_que_tag_data = await connection.fetch(q, L5_id)
                else:
                    db_result_que_tag_data = []

                q = '''
                    SELECT ET.sect_data, ETM.lang_supported
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ET.ID=$1 AND ETM.origin_wl_id=$2;
                    '''
                db_result_test_data = await connection.fetchrow(q, L5_id, self.eg_hosttable_prefix)
                self.settings['log'].info(" ## DB_CALL: Admin Page UpdateAjaxL5_SectionMarks ajax for L5_id: %s marks" % L5_id)

        if db_result_que_tag_data:
            que_tag_data_ds = []
            for _ in db_result_que_tag_data:
                que_tag_data_ds.append([_['id'], _['tag_name']])            
        else:
            # Keeping "None" in general cases is important, to supress the "required" attribute of topic tagging kept in the front-end.
            # This nature is also documented near the query written for variable "db_result_que_tag_data"
            que_tag_data_ds = None

        if db_result_test_data:
            sec_node = escape.json_decode(db_result_test_data['sect_data'])[L5_Section]
            data = {
                'slug_pos': sec_node['slug_pos'],
                'slug_neg': sec_node['slug_neg'],
                'curr_que': sec_node['q_count']+1,
                'sec_topic': que_tag_data_ds,
                'lang_supported': escape.json_decode(db_result_test_data['lang_supported']),
                'topic_tag_ids_which_must_has_passage': getTopicTagIdsWhichMustHasPassage()
            }
            # TODO: Update the below to use `write_api_response`
            self.write(data)


class updateAjaxQuePreload(BaseHandler):
    @userLevel8
    async def get(self):
        '''
        Get a question using L5 ID, Section ID and Que ID
        '''
        q_data = {
            'lang_code': None,
            'lang_supported': None,
            'last_q_no': None, 
            'ans_arr': None,
            'max_marks': None,
            'neg_marks': None,
            'slug_pos': None,
            'slug_neg': None,
            'follows_previous': False,
            'q_passage': None,
            'sol_passage': None,
            'q_string': None,
            'q_option': None,
            'qtmpl': None,
            'sec_topic': None,
            'qa_topic_id': None,
            'qa_difficulty_id': None,
            'qc_details': None,
            'topic_tag_ids_which_must_has_passage': getTopicTagIdsWhichMustHasPassage()
        }
        q_no = int(self.get_argument('q_no'))
        L2_id = int(self.get_argument('qs_L2'))
        L5_id = int(self.get_argument('qs_L5'))
        L5_Section = self.get_argument('qs_L5_Section')
        lang_code = self.get_argument('qs_lang_code', 'default')

        async with self.settings['pool'].acquire() as connection:
            '''
            When question topics are added at an L2, then adding it to a question is mandatory as per the current front-end logic.
            This design is good for us because we want every added question to be topic tagged for maximal organization. However enforcing the same
            for a whitelabel client is not good, when they need flexibility. Until that feature is developed, we are sending the topic data only for us.
            Therefore for empty cases, the front-end will automatically hide the topic tagging option and its manadtory nature will be supressed.
            '''
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                q = '''
                    SELECT EGQT.ID, EGQT.tag_name
                    FROM eg_global_question_tags AS EGQT
                    INNER JOIN eg_l2_id_global_question_tags_mapping AS QTM ON QTM.que_tag_id = EGQT.ID
                    WHERE QTM.l2_id = $1
                    ORDER BY EGQT.tag_name;
                    '''
                db_result_que_tag_data = await connection.fetch(q, L2_id)
            else:
                db_result_que_tag_data = []

            q = '''
                SELECT ET.qdata, ET.answer, ET.sect_data, ET.sol_passage, ETM.lang_supported
                FROM eg_tests AS ET
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                WHERE ET.ID = $1 AND ETM.origin_wl_id = $2;
                '''
            db_result_test_data = await connection.fetchrow(q, L5_id, self.eg_hosttable_prefix)

        # Prepare the question topic tagging data. Do make sure that it, any chagne doesn't breaks the existing design, that its None when there is no data as there are checks in frontend for `null`.
        if db_result_que_tag_data:
            q_data['sec_topic'] = []
            for _ in db_result_que_tag_data:
                q_data['sec_topic'].append([_['id'], _['tag_name']])  
        # Update the other deatils related to the question
        if db_result_test_data:
            lang_supported = escape.json_decode(db_result_test_data['lang_supported'])
            # Default cases happen when page is reloaded without any language selection being made.
            if lang_code == 'default':
                lang_code = lang_supported[0]

            # In general ensure key choice is in supported language
            if lang_code in lang_supported:
                qdata = escape.json_decode(db_result_test_data['qdata'])
                sect_data = escape.json_decode(db_result_test_data['sect_data'])
                answer = escape.json_decode(db_result_test_data['answer'])
                sol_passage = escape.json_decode(db_result_test_data['sol_passage']) if db_result_test_data['sol_passage'] else dict()
                for sec_node in qdata['sec_details']:
                    if sec_node['sec_id'] == L5_Section:

                        if 0 <= q_no < len(sec_node['sec_questions']):
                            que_node = sec_node['sec_questions'][q_no]
                            if self.eg_hosttable_prefix in [1, 2]:
                                # Find QC details
                                async with self.settings['pool'].acquire() as connection:
                                    q = '''
                                        SELECT ID AS id, status AS status, qc_review_fail_comment AS comment, qc_review_fail_screenshots AS screenshots, qc_review_user_id, 'qc' AS verified_type
                                        FROM eg_%s_question_quality_check_tracking
                                        WHERE test_id=$1 AND sec_id=$2 AND q_id=$3 AND lang_code=$4
                                        ORDER BY qc_date DESC;
                                        ''' % self.eg_hosttable_prefix
                                    qc_res = await connection.fetchrow(q, L5_id, L5_Section, que_node['qid'], lang_code)
                                    if qc_res:
                                        q_data['qc_details'] = dict(qc_res)
                                    else:
                                        q = '''
                                            SELECT ID AS id, status AS status, qp_review_fail_comment AS comment, qp_review_fail_screenshots AS screenshots, 'qp' AS verified_type
                                            FROM eg_%s_question_question_pass_tracking
                                            WHERE test_id=$1 AND sec_id=$2 AND q_id=$3 AND lang_code=$4
                                            ORDER BY qp_date DESC;
                                            ''' % self.eg_hosttable_prefix
                                        qp_res = await connection.fetchrow(q, L5_id, L5_Section, que_node['qid'], lang_code)
                                        if qp_res:
                                            q_data['qc_details'] = dict(qp_res)

                                    # Get data for current question tag from eg_global_question_tag_mapping
                                    q = '''
                                        SELECT que_topic_id, que_signature
                                        FROM eg_global_question_tag_mapping
                                        WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                                        '''
                                    db_result_que_data = await connection.fetchrow(q, L5_id, L5_Section, que_node['qid'], int(lang_code))
                                    if db_result_que_data:
                                        q_data['qa_topic_id'] = db_result_que_data['que_topic_id']

                                        # Current Affairs tag is manually excluded from the result of the following query when editing questions from L2 other than Current Affairs (L2 ID 1536)
                                        l3_tags_to_exclude, current_affairs_l2_id = ['Previous Year Paper'], 1536
                                        if L2_id != current_affairs_l2_id:
                                            l3_tags_to_exclude.append('Current Affairs')

                                        q = '''
                                            SELECT DISTINCT ON (EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id) L0.exam_name AS L0_name, L1.exam_name AS L1_name, L2.exam_name AS L2_name, L3.section_name AS L3_name, L4.section_name AS L4_name, EGQTM.lang_id,
                                            ET.test_name AS L5_name, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EQQCT.status AS qc_status, EQQCT.ID AS qc_id, EQQCT.qc_review_user_id, EQQPT.status AS qp_status, EQQPT.ID AS qp_id
                                            FROM eg_tests AS ET
                                            INNER JOIN eg_sections AS L4 ON L4.ID = ET.section_id
                                            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                                            LEFT JOIN eg_l3_tag_name_mapping AS L3TNP ON L3TNP.l3_id = L3.ID
                                            LEFT JOIN eg_l3_tags AS L3T ON L3T.ID = L3TNP.l3_tag_id
                                            INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                                            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                                            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                                            INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = ET.ID
                                            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                                            LEFT JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                                            LEFT JOIN eg_%s_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                                            WHERE ETM.origin_wl_id = $1 AND EGQTM.que_signature = $2 AND ((EGQTM.l5_id = $3 AND EGQTM.sec_id = $4 AND EGQTM.q_id = $5) OR L3T.tag_name_1 != ALL($6::TEXT[]));
                                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                                        db_result_duplicate_que_data_list = await connection.fetch(q, self.eg_hosttable_prefix, db_result_que_data['que_signature'], L5_id, L5_Section, que_node['qid'], l3_tags_to_exclude)
                                        if db_result_duplicate_que_data_list:
                                            q_data['duplicate_que_data_list'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l3_name'], _['l4_name'], _['l5_name'], _['l5_id'], _['sec_id'], _['q_id'], _['qp_status'], _['qp_id'], _['qc_status'], _['qc_id'], _['qc_review_user_id'], _['lang_id']] for _ in db_result_duplicate_que_data_list]

                            if q_no > 0:
                                q_data['follows_previous'] = sec_node['sec_questions'][q_no - 1]['order_sign'][1] == que_node['order_sign'][1]
                            if 'pid' in que_node:
                                q_data['q_passage'] = sec_node['passages'][que_node['pid']][lang_code]
                            if 'spid' in que_node:
                                q_data['sol_passage'] = sol_passage[L5_Section][que_node['spid']][lang_code]
                            if 'qd_id' in que_node:
                                q_data['qa_difficulty_id'] = que_node['qd_id']

                            q_data['q_id']           = que_node['qid']
                            q_data['lang_supported'] = lang_supported
                            q_data['last_q_no']      = len(sec_node['sec_questions']) 
                            q_data['lang_code']      = lang_code
                            q_data['max_marks']      = que_node['max_marks']
                            q_data['neg_marks']      = que_node['neg_marks']
                            q_data['qtmpl']          = que_node['qtmpl']
                            q_data['slug_pos']       = sect_data[L5_Section]['slug_pos']
                            q_data['slug_neg']       = sect_data[L5_Section]['slug_neg']
                            q_data['q_string']       = que_node['que'][lang_code]['q_string']
                            q_data['q_option']       = que_node['que'][lang_code]['q_option']
                            q_data['ans_arr']        = answer[L5_Section][que_node['qid']][lang_code]

                            break
                        else:
                            return  self.write_api_response("", False, "<h1>Invalid Question</h1>")
                self.write_api_response(q_data)
            else:
                return self.write_api_response("", False, "<h1>Invalid language</h1>")
        else:
            raise HTTPError(403, "Not authenticated by origin source")


class UpdateAjaxL5_SectionQuestion(BaseHandler):
    @userLevel8
    async def get(self):
        '''
        Retrieve all the question by section id
        '''
        L5_id = self.get_argument('L5_id')
        L5_Section = self.get_argument('L5_Section')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT ET.qdata
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                    WHERE ET.ID=$1 AND ETM.origin_wl_id=$2;;
                    '''
                qdata = await connection.fetchval(q, int(L5_id), self.eg_hosttable_prefix)
                self.settings['log'].info(" ## DB_CALL: Admin Page ajax for question count dropdown in L5_Section: %s" % L5_Section)
        if qdata:
            qdata = escape.json_decode(qdata)
            for section in qdata['sec_details']:
                if section['sec_id'] == L5_Section:
                    data = [(que['qid'], idx+1) for idx, que in enumerate(section['sec_questions'])]
                    self.write(escape.json_encode(data))
                    break
        else:
            raise HTTPError(403, "Not authenticated by origin source")


class updateAjaxTaxonomyReorder(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        res = None
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                if self.get_argument('L0_id', None) is not None:
                    q = "SELECT ID, exam_name AS name, popularity FROM eg_exams WHERE parent_id=$1 AND level=1 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L0_id')))
                elif self.get_argument('L1_id', None) is not None:
                    q = "SELECT ID, exam_name AS name, popularity FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L1_id')))
                elif self.get_argument('L2_id', None) is not None:
                    q = "SELECT ID, section_name AS name, popularity FROM eg_sections WHERE exam_id=$1 AND level=3 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L2_id')))
                elif self.get_argument('L3_id', None) is not None:
                    q = "SELECT ID, section_name AS name, popularity FROM eg_sections WHERE parent_id=$1 AND level=4 ORDER BY popularity;"
                    res = await connection.fetch(q, int(self.get_argument('L3_id')))
                elif self.get_argument('L4_id', None) is not None:
                    q = '''
                    SELECT
                        ET.ID, ET.test_name AS name, ETM.popularity
                    FROM
                        eg_tests AS ET
                    INNER JOIN
                        eg_test_meta AS ETM
                    ON
                        ET.ID = ETM.ID
                    WHERE
                        ET.section_id=$1
                    ORDER BY ETM.popularity;
                    '''
                    res = await connection.fetch(q, int(self.get_argument('L4_id')))

        base = '''
        <table border="1" width="1000" align="center">
            <tr>
                <th style="text-align: center;">ID</th>
                <th style="text-align: center;">Name</th>
                <th style="text-align: center;">Popularity</th>
            </tr>
            %s
        <input type="text" name="ids" value="%s" hidden>
        </table>
        '''
        temp = ""
        for row in res:
            temp += '<tr><td>{0}</td><td>{1}</td><td><input type="number" name="{0}" value={2} min="-500" max="1000" step="1" required></span></td></tr>'.format(
                row['id'], row['name'], row['popularity']
            )
        ids = urlsafe_b64encode(escape.json_encode([r['id'] for r in res]).encode()).decode()
        base = base % (temp, ids)
        self.write(base)


class updateAjaxUserInfo(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        uid = self.get_argument('uid')
        if not uid.isdigit():
            return "<h1>Invalid Value</h1>"
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_users WHERE ID=$1;"
                res = await connection.fetchrow(q, int(uid))
        data = '''
        <table border="1" width="400" align="center">
            <tr><td>Name</td><td>%s</td></tr>
            <tr><td>Email</td><td>%s</td></tr>
            <tr><td>Phone</td><td>%s</td></tr>
        </table>
        <br>
        ''' % (res['user_name'], res['user_email'], res['user_phone'])
        self.write(data)


class ajaxToggleFeature(BaseHandler): 
    @privdomainauthenticated
    @salesTeam
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("admin/features_toggle.html")
        
        elif action == 'get_data':
            page = int(self.get_argument('page', 1))
            search = self.get_argument('search', None)
            optional_args = []
            mod_optional_q =  ""
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page

            if search:
                # Search for the client's domain
                mod_optional_q = "WHERE EWC.domain ILIKE $3"
                keyword = await self.sanitize_input(search)
                keyword = '%'+keyword.lower()+'%'
                optional_args.append(keyword)

            response_ds = list()
            async with self.settings['pool'].acquire() as connection:
                # Below feature are mentiond in the column of "eg_whitelabel_clients" and values will be set for all clients
                q = '''
                    SELECT EWC.id , EWC.domain, EWC.payu_exclusive, EWC.show_poweredby, EWC.ft_allow_clap, EWC.ft_allow_offers, EWC.ft_allow_offline_pay, EWC.ft_allow_sso, EWC.ft_allow_l2_single, EWC.ft_allow_package_l5_test_limit, COUNT(1) OVER() AS total_row_count
                    FROM eg_whitelabel_clients AS EWC
                    %s
                    ORDER BY EWC.ID
                    LIMIT $1 OFFSET $2;
                    '''% mod_optional_q
                clients_features_1 = await connection.fetch(q, max_items_per_page, offset, *optional_args)
                client_ids = []
                for _ in clients_features_1:
                    client_ids.append(_['id'])
                # Below features are set as meta and is not necessary that their values will be set for all clients.
                q = '''
                    SELECT EWCF.client_id AS client_id, EWCF.meta_key AS meta_key, EWCF.meta_value  AS meta_value
                    FROM eg_whitelabel_client_features  AS EWCF
                    WHERE EWCF.meta_key = ANY($1::text[])
                    AND EWCF.client_id = ANY($2::INT[]);
                    '''
                clients_features_2 = await connection.fetch(q, ['pg_no_razorpay', 'pg_no_paytm', 'ft_disallow_test_reattempt', 'ft_allow_coupon_menu', 'ft_hide_popular_exams', 'show_exam_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_allow_online_tests', 'ft_show_in_review_tests','ft_hide_packages', 'ft_show_quizes', 'show_client_owned_content_quiz', 'ft_dynamic_test_creation', 'ft_show_news_and_current_affairs', 'ft_homepage_exam_vertical_data', 'ft_test_security_mechanisms', 'ft_allow_live_class_recording', 'ft_allow_no_min_value_discount', 'ft_refer_and_earn', 'ft_allow_e_library', 'ft_exam_calendar','ft_allow_video_course', 'ft_duplicate_video_course', 'ft_allow_sms_provider', 'ft_disable_portal', 'ft_allow_international_currency', 'ft_allow_multi_res_video', 'ft_stripe_enabled', 'ft_allow_bulk_signup', 'ft_allow_package', 'ft_allow_sub_admin_access',  'ft_allow_signup_customisation', 'ft_allow_app_theme_customisation', 'ft_reduce_min_base_price_to_10'], client_ids)

            # Remodel "clients_features_2" for quick access while arranging "clients_features_1"
            clients_features_2_remodelled = dict()
            for row_ft_2 in clients_features_2:
                cl_id = row_ft_2['client_id']
                if cl_id not in clients_features_2_remodelled:
                    clients_features_2_remodelled[cl_id] = dict()
                clients_features_2_remodelled[cl_id][row_ft_2['meta_key']] = row_ft_2['meta_value']

            # Final data aggregation to prepare "response_ds"
            for row_ft_1 in clients_features_1:
                client_ft_row = [
                    row_ft_1['id'],                                             # Integer
                    row_ft_1['domain'],                                         # string
                    row_ft_1['payu_exclusive'],                                 # Boolean
                    row_ft_1['show_poweredby'],                                 # Boolean
                    row_ft_1['ft_allow_clap'],                                  # Boolean
                    row_ft_1['ft_allow_offers'],                                # Boolean
                    row_ft_1['ft_allow_offline_pay'],                           # Boolean
                    row_ft_1['ft_allow_sso'],                                   # Boolean
                    row_ft_1['ft_allow_l2_single'],                             # Boolean
                    row_ft_1['ft_allow_package_l5_test_limit'],                 # Boolean
                    clients_features_2_remodelled.get(row_ft_1['id'], dict())   # Dictionary
                ]
                response_ds.append(client_ft_row)
            response={
                'total_clients':clients_features_1[0]['total_row_count'] if clients_features_1 else 0,
                'clients_data':response_ds,
                'priviledged_client_id': self.settings['whitelabel_priviledge_client_id']
            }
            self.write_api_response(response)
        
        else:
            return self.write_api_response("", False, "Invalid request!")

    @privdomainauthenticated
    @salesTeam
    async def post(self):
        '''
        This handler does update two tables eg_whitelabel_clients & eg_whitelabel_client_features as per requirement.
        Previously we are using eg_whitelabel_clients to store the features setting of the whitelabel cilent.
        eg_whitelabel_client_features is a new table which will store the whitelabel client features setting.
        To give support both workflow, the action query paremeter is introduced.
            • update_old_feature: old workflow
                (update is broadcasted to all app servers)
            • update_new_feature: new workflow
                (update is not broadcasted as they are not kept in memory. these are random features that can be discovered at runtime)
        '''

        action = self.get_argument("action")

        # Below feature changes need to be broadcasted as they are kept in memory
        if action == 'update_old_feature':
            wc_id = int(self.get_body_argument("wc_id"))
            feature_name = self.get_body_argument("feature")

            # Verify "feature_name" before updating database
            allowed_feature_keys = {'payu_exclusive', 'show_poweredby', 'ft_allow_clap', 'ft_allow_offers', 'ft_allow_offline_pay', 'ft_allow_sso', 'ft_allow_l2_single', 'ft_allow_package_l5_test_limit', 'ft_disable_portal'}
            if feature_name not in allowed_feature_keys:
                return self.write_api_response("", False, "Invalid keys provided")

            # Update key in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_whitelabel_clients SET %s = NOT %s WHERE id = $1 RETURNING domain, fqdn, %s;" % (feature_name, feature_name, feature_name)
                    db_result_wc_details = await connection.fetchrow(q, wc_id)
                    activity_type = 1 if db_result_wc_details[feature_name] else 0

                    if activity_type == 1:
                        if feature_name == 'ft_allow_sso':
                            client_name = db_result_wc_details['domain']
                            client_id = gen_salt(24)
                            client_secret = gen_salt(48)
                            token_endpoint_auth_method = 'client_secret_basic'
                            response_type = escape.json_encode(["code"])
                            grant_type = escape.json_encode(["authorization_code"])
                            redirect_uri = escape.json_encode(['%s/sso_client/auth_callback' % db_result_wc_details['fqdn']])
                            scope = escape.json_encode(["openid", "profile", "email"])
                            client_sso_login_endpoint = ''
                            client_cookie_authentication_endpoint = ''
                            client_login_cookie_name = ''

                            q = '''
                                INSERT INTO eg_oauth2_clients (client_name, client_id, client_secret, token_endpoint_auth_method, response_type, grant_type, redirect_uri, scope, origin_wl_id, client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                                ON CONFLICT (origin_wl_id)
                                DO NOTHING;
                                '''
                            await connection.execute(q, client_name, client_id, client_secret, token_endpoint_auth_method, response_type, grant_type, redirect_uri, scope, wc_id, client_sso_login_endpoint, client_cookie_authentication_endpoint, client_login_cookie_name)

                    # Create record of user who has changed feature for the client. Store UserID, feature name, activity type and client ID.
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, wc_id, feature_name, activity_type)

            # Broadcase app-servers to update their memory
            await broadcastUpdate(self.settings['log'], wc_id)

            # Return response
            self.write_api_response(1)

        # Below features need nod be broadcasted as they are retrieved at runtime from database
        elif action == 'update_new_feature':
            wc_id = int(self.get_body_argument("wc_id"))
            feature_name = self.get_body_argument("feature")
            feature_current_status = int(self.get_body_argument('feature_current_status'))
            # Verify "feature_name" before updating database
            allowed_feature_keys = {'pg_no_razorpay', 'pg_no_paytm', 'ft_disallow_test_reattempt', 'ft_allow_coupon_menu', 'ft_hide_popular_exams', 'show_exam_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_allow_online_tests', 'ft_show_in_review_tests', 'ft_hide_packages', 'ft_show_quizes', 'show_client_owned_content_quiz', 'ft_dynamic_test_creation', 'ft_show_news_and_current_affairs', 'ft_homepage_exam_vertical_data', 'ft_test_security_mechanisms', 'ft_allow_live_class_recording', 'ft_allow_no_min_value_discount', 'ft_refer_and_earn', 'ft_allow_e_library', 'ft_exam_calendar', 'ft_allow_video_course', 'ft_duplicate_video_course', 'ft_allow_sms_provider', 'ft_allow_international_currency', 'ft_disable_portal', 'ft_allow_multi_res_video', 'ft_stripe_enabled', 'ft_allow_bulk_signup', 'ft_allow_package', 'ft_allow_sub_admin_access', 'ft_allow_signup_customisation', 'ft_allow_app_theme_customisation', 'ft_reduce_min_base_price_to_10'}
            if feature_name not in allowed_feature_keys:
                return self.write_api_response("", False, "Invalid keys provided")

            feature_value = '1'    # To enable toggle feature '1' is added as value.
            if feature_name in ['ft_allow_video_course', 'ft_allow_international_currency', 'ft_allow_package']:
                feature_value = self.get_body_argument("feature_value")
            
            if feature_name in ['ft_disable_portal', 'ft_duplicate_video_course', 'ft_allow_package'] and wc_id == self.settings['whitelabel_priviledge_client_id']:
                # Do not allow enabling/disabling feature for priviledge client
                return self.write_api_response("", False, "This feature can't be enabled/disabled for priviledged client")
            
            # Update key in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if not feature_current_status:
                        if feature_name == 'ft_allow_sub_admin_access':
                            feature_data = escape.json_decode(self.get_body_argument("feature_value"))
                            feature_value = feature_data['sub_admin_count']
                            feature_amount = feature_data['amount_charged']
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            await connection.execute(q, wc_id, feature_name)
                        add_client_feature_values = [[wc_id, feature_name, feature_value]]
                        if feature_name == 'ft_duplicate_video_course':
                            q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            allow_video_course_enabled = await connection.fetchval(q, wc_id, "ft_allow_video_course")
                            if allow_video_course_enabled == 0:
                                return self.write_api_response("", False, "Video Course is not allowed for the client so it can't be dupicated")
                        elif feature_name == 'ft_allow_international_currency':
                            ''' 
                            Here we are adding this condition because we want below restrictions for those clients only which are dealing in currency other than Rupees.
                            Restrictions are:
                                1. There must not be any pre-existing transactions on the portal.
                                2. Paypal or stripe should be enabled.
                                3. Paypal should be enabled for the supported currencies.
                                4. For T+2 stripe should be enabled, paypal doesn't support T+2.
                                5. Prices should be updated if currency is other than rupees.
                            '''
                            if feature_value != '1':
                                q = "SELECT SUM(amount)::FLOAT FROM eg_%s_payment_transactions;" % wc_id
                                total_amount = await connection.fetchval(q)
                                if total_amount > 0:
                                    return self.write_api_response('', False, "International currency can't be enabled.\nTransactions are already done on client's portal.")
                                client_features, q = [], '''
                                    SELECT meta_key
                                    FROM eg_whitelabel_client_features
                                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                                    '''
                                db_result_client_feature = await connection.fetch(q, wc_id, ["ft_allow_runtime_revenue_sharing", "pg_no_paytm", "ft_custom_paypal_json", "ft_stripe_enabled", "pg_no_razorpay"])
                                for row in db_result_client_feature:
                                    client_features.append(row['meta_key'])
                                if "ft_stripe_enabled" not in client_features and "ft_custom_paypal_json" not in client_features:
                                    return self.write_api_response('', False, "International currency can't be enabled.\nPlease enable Stripe/Paypal payment gateway in the portal.")
                                elif 'ft_custom_paypal_json' in client_features and feature_value not in ['2', '3', '5']:
                                    return self.write_api_response('', False, "International currency can't be enabled.\nPaypal doesn't support provided currency.")
                                elif 'ft_allow_runtime_revenue_sharing' in client_features and 'ft_custom_paypal_json' in client_features:
                                    return self.write_api_response("", False, "International currency can't be enabled.\nPaypal doesn't support T+2, Please disable T+2 for the client and try again.")
                                # Removing paytm and razorpay at the time of enabling intenational currency.
                                payment_gateway_list = ['pg_no_paytm', 'pg_no_razorpay']
                                await removeOtherPaymentGateway(connection, payment_gateway_list, wc_id)
                                currency_detail = await getCurrencyDetailsByCurrencyId(connection, feature_value)
                                currency_exchange_rate = currency_detail['exchange_rate']
                                q = '''
                                    UPDATE eg_%s_exam_package_wl_client
                                    SET pack_curr_price = pack_curr_price/$1, pack_orig_price = pack_orig_price/$1;
                                    ''' % wc_id
                                await connection.execute(q, currency_exchange_rate)
                                q = '''
                                    UPDATE eg_video_courses
                                    SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                    WHERE origin_wl_id = $2;
                                    '''
                                await connection.execute(q, currency_exchange_rate, wc_id)
                                q = '''
                                    UPDATE eg_live_class_courses
                                    SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                    WHERE origin_wl_id = $2;
                                    '''
                                await connection.execute(q, currency_exchange_rate, wc_id)
                                q = '''
                                    UPDATE eg_ebook_courses
                                    SET orig_price = orig_price/$1, curr_price = curr_price/$1
                                    WHERE origin_wl_id = $2;
                                    '''
                                await connection.execute(q, currency_exchange_rate, wc_id)

                            q = '''
                                ALTER TABLE eg_%s_signup_temp_session
                                ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;
                                ''' % wc_id
                            await connection.execute(q)
                            
                            q = '''
                                ALTER TABLE eg_%s_users
                                ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;
                                ''' % wc_id
                            await connection.execute(q)

                        elif feature_name == 'ft_stripe_enabled':
                            payment_gateway_list = ['pg_no_paytm', 'pg_no_razorpay', 'ft_custom_paypal_json']
                            await removeOtherPaymentGateway(connection, payment_gateway_list, wc_id)
                        if feature_name in ['ft_allow_sub_admin_access', 'ft_allow_app_theme_customisation', 'ft_allow_signup_customisation']:
                            if feature_name != 'ft_allow_sub_admin_access':
                                feature_amount = self.get_body_argument("feature_value")
                            feature_transaction_type = {
                                'ft_allow_sub_admin_access' : 1,
                                'ft_allow_app_theme_customisation' : 3,
                                'ft_allow_signup_customisation' : 4
                            }
                            q = '''
                                INSERT INTO eg_global_user_transaction(origin_wl_id, transaction_type, transaction_amount)
                                VALUES($1, $2, $3);
                                '''
                            await connection.execute(q, wc_id, feature_transaction_type[feature_name], feature_amount)
                        # Include revenue sharing for Video Courses or E-Library feature enable if it has not been added in the revenue_relationship_breakdown.
                        if feature_name in ['ft_allow_e_library', 'ft_allow_video_course', 'ft_allow_package']:
                            q = '''
                                SELECT account_id, revenue_relationship_breakdown
                                FROM eg_affiliate_client_revenue_relationship
                                WHERE revenue_relationship_model_code = 1 AND origin_wl_id = $1 AND currently_active;
                                '''
                            client_revenue_relationship_data = await connection.fetchrow(q, wc_id)
                            if client_revenue_relationship_data:
                                revenue_relationship_breakdown = escape.json_decode(client_revenue_relationship_data['revenue_relationship_breakdown'])
                                if feature_name in ['ft_allow_e_library', 'ft_allow_video_course']:
                                    video_course_pack_type, video_course_default_validity, ebook_course_pack_type, ebook_course_default_validity = os.getenv('VIDEO_COURSE_PACK_TYPE'), os.getenv('VIDEO_COURE_DEFAULT_VALIDITY'), os.getenv('EBOOK_COURSE_PACK_TYPE'), os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY')
                                if (feature_name == 'ft_allow_video_course' and video_course_pack_type not in revenue_relationship_breakdown) or (feature_name == 'ft_allow_e_library' and ebook_course_pack_type not in revenue_relationship_breakdown) or (feature_name == 'ft_allow_package'):
                                    q = '''
                                        SELECT meta_value
                                        FROM eg_general_configurations_data
                                        WHERE meta_key = $1; 
                                        '''
                                    base_price_sharing_prices_modal = escape.json_decode(await connection.fetchval(q, 'default_base_price_sharing_prices_map'))
                                    # Get a random package type from existing revenue_relationship_breakdown to calculate sharing percentage
                                    pack_type = next(iter(revenue_relationship_breakdown.keys()))
                                    for modal_type in base_price_sharing_prices_modal:
                                        if pack_type in base_price_sharing_prices_modal[modal_type]:
                                            client_sharing_percentage = revenue_relationship_breakdown[pack_type]['365'] / base_price_sharing_prices_modal[modal_type][pack_type]['365']
                                            if feature_name == 'ft_allow_video_course':
                                                revenue_relationship_breakdown[video_course_pack_type] = {video_course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][video_course_pack_type][video_course_default_validity] * client_sharing_percentage, 2)}
                                            elif feature_name == 'ft_allow_e_library':
                                                revenue_relationship_breakdown[ebook_course_pack_type] = {ebook_course_default_validity: round(base_price_sharing_prices_modal["uncovered_packs_breakdown"][ebook_course_pack_type][ebook_course_default_validity] * client_sharing_percentage, 2)}
                                             # Deactivating revenue sharing marking currently_active as NULL from eg_affiliate_client_revenue_relationship 
                                            elif feature_name == 'ft_allow_package':
                                                pack_type_mapping = {
                                                    '1' : ['PT_1'],
                                                    '2' : ['PT_3'],
                                                    '3' : ['PT_4'],
                                                    '4' : ['PT_6'],
                                                    '5' : ['PT_4'],
                                                    '6' : ['PT_4'],
                                                    '7' : ['PT_1', 'PT_2', 'PT_4'],
                                                    '8' : ['PT_1', 'PT_2', 'PT_4'],
                                                    '9' : ['PT_1', 'PT_2', 'PT_4']
                                                }
                                                feature_value = escape.json_decode(feature_value)
                                                allowed_pack_type = []
                                                for package in feature_value["allowed_packages"]:
                                                    allowed_pack_type.extend(pack_type_mapping[package])
                                                allowed_pack_type = list(set(allowed_pack_type))
                                                pack_type_to_be_added = [pack_type for pack_type in allowed_pack_type if pack_type not in revenue_relationship_breakdown.keys()]
                                                if pack_type_to_be_added:
                                                    pack_type_to_be_added_object = dict()
                                                    for pack_type in pack_type_to_be_added:
                                                        pack_type_to_be_added_object[pack_type] = dict() 
                                                        if pack_type in ['PT_1', 'PT_2', 'PT_3', 'PT_6']:
                                                            for validity in base_price_sharing_prices_modal['model_breakdown'][pack_type].keys():
                                                                pack_type_to_be_added[pack_type][validity] = round((base_price_sharing_prices_modal['model_breakdown'][pack_type][validity] * client_sharing_percentage), 2)
                                                        elif pack_type in ['PT_4']:
                                                            for validity in base_price_sharing_prices_modal['uncovered_packs_breakdown'][pack_type].keys():
                                                                pack_type_to_be_added_object[pack_type][validity] = round((base_price_sharing_prices_modal['uncovered_packs_breakdown'][pack_type][validity] * client_sharing_percentage), 2)
                                                    revenue_relationship_breakdown.update(pack_type_to_be_added_object)
                                            if feature_name in ['ft_allow_e_library', 'ft_allow_video_course']:
                                                q = '''
                                                    UPDATE eg_affiliate_client_revenue_relationship 
                                                    SET currently_active = NULL 
                                                    WHERE origin_wl_id = $1;
                                                    '''
                                                await connection.execute(q, wc_id)
                                                # Adding new entry for revenue sharing including Video Course or E-Library in eg_affiliate_client_revenue_relationship
                                                q = '''
                                                    INSERT INTO eg_affiliate_client_revenue_relationship(origin_wl_id, account_id, revenue_relationship_model_code, revenue_relationship_breakdown, currently_active)
                                                    VALUES($1, $2, $3, $4, $5);
                                                    '''
                                                await connection.execute(q, wc_id, client_revenue_relationship_data['account_id'], 1, escape.json_encode(revenue_relationship_breakdown), True)
                                            else:
                                                q = '''
                                                    UPDATE eg_affiliate_client_revenue_relationship 
                                                    SET revenue_relationship_breakdown = $2
                                                    WHERE origin_wl_id = $1 AND currently_active IS NOT NULL;
                                                    '''
                                                await connection.execute(q, wc_id, escape.json_encode(revenue_relationship_breakdown))
                                            break
                        q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
                        await connection.executemany(q, add_client_feature_values)
                    else:
                        remove_client_feature_values = [[wc_id, feature_name]]
                        if feature_name in  ['pg_no_paytm', 'pg_no_razorpay']:
                            if feature_name == 'pg_no_paytm':
                                q = "SELECT meta_key FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                                db_result_client_feature = await connection.fetch(q, wc_id, ["ft_allow_runtime_revenue_sharing", "ft_allow_international_currency"])
                                for row in db_result_client_feature:
                                    if row['meta_key'] == 'ft_allow_runtime_revenue_sharing':
                                        return self.write_api_response("", False, "Paytm pay feature can't be enabled.\nPlease disable T+2 for the client and try again")
                                    if row['meta_key'] == 'ft_allow_international_currency' and feature_value != '1':
                                        return self.write_api_response("", False, "Paytm payment gateway can't be enabled.\nInternational currency is enabled for the client")
                            payment_gateway_list = ['ft_stripe_enabled', 'ft_custom_paypal_json']
                            await removeOtherPaymentGateway(connection, payment_gateway_list, wc_id)
                        
                        if feature_name == 'ft_allow_video_course':
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            await connection.execute(q, wc_id, 'ft_duplicate_video_course')
                        
                        if feature_name == 'ft_allow_app_theme_customisation':
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            await connection.execute(q, wc_id, 'ft_app_theme_color_codes')
                        
                        
                        if feature_name == 'ft_allow_signup_customisation':
                            q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                            await connection.execute(q, wc_id, 'signup_form_fields')
                        
                        q = "DELETE FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                        await connection.executemany(q, remove_client_feature_values)

                        if feature_name == 'ft_allow_customize_extra_pages':
                            # Delete html files and url from client meta table. The convention for "meta_key" and "html_file" is the as preferred in "wl_admin.py".
                            # Therefore in case of any changes, please keep it in sync in both the places.
                            page_types = [
                                {
                                    'meta_key': 'url_about_us',
                                    'html_file': 'about_us.html'
                                },
                                {
                                    'meta_key': 'url_contact_us',
                                    'html_file': 'contact_us.html'
                                }
                            ]
                            html_directory = getWhitelabelClientMediaLocation('custom_html_pages', wc_id)
                            for page in page_types:
                                html_file_path = "%s/%s" % (html_directory, page['html_file'])
                                if os.path.exists(html_file_path):
                                    os.remove(html_file_path)
                                q = "UPDATE eg_whitelabel_client_meta SET meta_value = '' WHERE meta_key = $1 AND client_id = $2;"
                                await connection.execute(q, page['meta_key'], wc_id)

                    # Create record of user who has changed feature for the client. Store UserID, feature name, activity type and client ID.
                    activity_type = 1 if not feature_current_status else 0
                    q = "INSERT INTO eg_tracking_whitelabel_allowed_features_toggle (user_id, origin_wl_id, feature_key, activity_type) VALUES($1, $2, $3, $4);"
                    await connection.execute(q, self.current_user, wc_id, feature_name, activity_type)

            # Some specific task must be done during the feature settings change for some special setting
            feature_broadcast = ['ft_allow_coupon_menu', 'ft_allow_customize_extra_pages', 'ft_allow_test_report_pdf', 'ft_dynamic_test_creation']
            if feature_name in feature_broadcast:
                # Broadcase app-servers to update their memory
                await broadcastUpdate(self.settings['log'], wc_id)
            elif feature_name == 'ft_disable_portal':
                await broadcastUpdate(self.settings['log'], wc_id, 'disable_client_portal')
            elif feature_name == 'show_exam_menu':
                await createMenuJson(self.settings['pool'], wc_id)

            # Return response
            self.write_api_response(1)


class AllExamDetails(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)
        page = int(self.get_argument('page', 1))
        download_file = int(self.get_argument('download_file', 0))
        max_items_per_page = 50
        offset = (page - 1) * max_items_per_page  
        opt_args, mod_q = [], ""
        if not download_file :
            mod_q = "LIMIT $1 OFFSET $2"
            opt_args.extend((max_items_per_page, offset)) 
        if action is None:
            self.render("admin/get_all_exam_details.html")
        
        elif action == 'get_details':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT DISTINCT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.ID AS l2_id, L2.exam_name AS l2_name, L1.ID AS l1_id,  L0.ID AS l0_id, COUNT(1) OVER() AS total_row_count
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id=L0.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.ID
                    WHERE L2.level=2 
                    ORDER BY L2.ID
                    %s;
                    '''% mod_q
                res = await connection.fetch(q, *opt_args)
                self.settings['log'].info("## DB_CALL: Getting all L0 to L2 Data")
            response = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['l0_id'], _['l1_id']] for _ in res]
            if not download_file:
                response_ds = {
                    'exam_data':response,
                    'total_rows':res[0]['total_row_count'] if res else 0,
                }
                return self.write_api_response(response_ds)

            else:
                return self.write_api_response(response)

class getSortingGroupSignature(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        L5_id = int(self.get_argument('L5_id'))
        lang_code = self.get_argument('lang_code')
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                res = await connection.fetchrow(q, L5_id)
        qdata = escape.json_decode(res['qdata'])
        order_signatures = await IOLoop.current().run_in_executor(None, services.test_qdata_fixes_add_sorting_group_signature.main, qdata, lang_code)
        return self.write_api_response(order_signatures)

class GetQuestionPDF(BaseHandler):
    @privdomainauthenticated
    @userLevel5
    async def get(self):
        action = self.get_argument('action')
        if action == 'render_get_question_pdf':
            # Used for rendering the Get Questions PDF html page from admin
            self.render("admin/get_question_pdf/download_questionPDF.html")
        if action == 'render_download_question_pdf':
            # Used for rendering the Download Questions PDF html page from admin
            self.render("admin/get_question_pdf/questionPDF.html", rdata = self.eg_hosttable_meta)
        if action == 'get_download_question_pdf_data':
            # Used to get the data of test with arguments tests_id and lang_id
            test_id = int(self.get_argument("test_id"))
            lang_id = self.get_argument("lang_id")
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT qdata FROM eg_tests WHERE id=$1"
                    res = await connection.fetchrow(q, test_id)
            qdata = escape.json_decode(res['qdata'])
            data = [ qdata['test_name'], [] ]
            for sec in qdata['sec_details']:
                temp = [ sec['sec_name'][lang_id], [] ]
                for idx, sec_ques in enumerate(sec['sec_questions']):
                    # Second index in the appended array is not used any where but kept as dummy so that we can re-use the existing test_report_pdf.js
                    temp[1].append( [ idx+1, "", sec_ques['que'][lang_id]['q_string'], sec_ques['que'][lang_id]['q_option'] ] )
                data[1].append( temp )
            self.write_api_response(data)

class OpenFreshdeskTickets(BaseHandler):
    '''
    This handler shows the Open FreshDesk Tickets Link according to Whitelabel Clients
    '''
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render("admin/open_freshdesk_tickets.html")
            
        elif action == 'get_client_data':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EWC.ID AS id, EWC.domain AS domain_name
                    FROM eg_whitelabel_clients AS EWC
                    ORDER BY EWC.ID 
                    '''
                res = await connection.fetch(q)
            response_ds = [[ _['id'], _['domain_name'] ] for _ in res]
            self.write_api_response(response_ds)

        elif action == 'get_fdesk_data':
            origin_wl_id = int(self.get_argument('clientID'))
            page = int(self.get_argument('page', 1))
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ERP.freshdesk_ticket_id As f_id, EFQET.question_error_type AS question_error_type,ERP.date_submitted ::TEXT as date_created, COUNT(1) OVER() AS total_row_count
                    FROM eg_%s_report_question AS ERP
                    INNER JOIN eg_freshdesk_ticket_insight AS EFTI ON EFTI.freshdesk_ticket_id=ERP.freshdesk_ticket_id
                    INNER JOIN eg_freshdesk_l5_question_error_types  AS EFQET ON EFQET.ID=EFTI.l5_question_error_type_id
                    WHERE EFTI.freshdesk_ticket_status=2 AND ERP.freshdesk_ticket_id is NOT NULL 
                    ORDER BY date_created DESC LIMIT $1 OFFSET $2;
                    ''' % origin_wl_id
                res = await connection.fetch(q, max_items_per_page, offset)
                self.settings['log'].info("## DB_CALL: Checking For Freshdesk Data ")

            response_ds ={
                'total_tickets':res[0]['total_row_count'] if res else 0,
                'tickets_data':[[ _['f_id'], _['date_created'], _['question_error_type']] for _ in res]
            } 
            self.write_api_response(response_ds)
        else:
            #For Invalid Request
            return self.write_api_response('', False, 'Invalid request')

class L2AppNotReleased(BaseHandler):
    @privdomainauthenticated
    @userLevel8
    async def get(self):
        action = self.get_argument('action', None)
        
        if action is None:
            self.render("admin/l2_app_not_released.html")
        
        elif action == 'get_l2_data':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT DISTINCT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.ID AS l2_id, L2.exam_name AS l2_name, COUNT(1) AS test_count
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id=L0.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.ID
                    INNER JOIN eg_sections AS L4 ON L4.exam_id=L2.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id=L4.ID
		            INNER JOIN eg_test_meta AS LL5 ON LL5.ID=L5.ID
                    INNER JOIN eg_1_section_subscription AS LL4 ON LL4.ID=L4.ID
                    LEFT JOIN  eg_android_app_packages AS EAAP ON L2.ID = EAAP.l2_id   
                    WHERE EAAP.l2_id IS NULL AND L2.level=2 AND LL5.visibility=9
                    GROUP BY L0.ID, L1.ID, L2.ID
                    ORDER BY L2.ID;
                    '''
                res = await connection.fetch(q)
                self.settings['log'].info("## DB_CALL: Checking  in eg_exams ")

            response_ds = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l2_id'], _['test_count']] for _ in res]
            self.write_api_response(response_ds)


class ChangeCouponGroup(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("admin/coupons/change_coupon_group.html")

        if action == 'get_coupon_groups':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, group_name, validity::INTEGER
                    FROM eg_coupon_groups
                    WHERE activation_code_only=true AND purchasable=true
                    ORDER BY group_name, validity;
                    '''
                res = await connection.fetch(q)
            data = [(_['id'], _['group_name'], _['validity']) for _ in res]
            return self.write_api_response(data)

        if action == 'get_coupon_details':
            coupon_code = self.get_argument('coupon_code')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ECG.ID AS coupon_group_id, EC.ID AS coupon_id, ECG.group_name, ECG.validity::INTEGER, EC.total_issueable::INTEGER, activation_count::INTEGER
                    FROM eg_%s_coupons AS EC
                    INNER JOIN eg_coupon_groups AS ECG ON ECG.ID=EC.coupongroup_id
                    WHERE EC.coupon_code=$1 OR EC.local_id::TEXT=$1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, coupon_code)

            if res is None:
                return self.write_api_response("", False, 'Invalid Coupon Code')
            elif res['total_issueable'] > 1:
                # These coupon are promotional coupons, only non promotional coupons are allowed for the group change.
                return self.write_api_response("", False, 'Group cannot be changed for this coupon')
            elif res['activation_count'] > 0:
                # Group cannot be changed for already used coupons because the coupon, which already been consumed cannot be altered.
                return self.write_api_response("", False, 'Coupon already used, cannot be changed')
            else:
                data = [res['coupon_group_id'], res['coupon_id'], res['group_name'], res['validity'], res['total_issueable']]
                return self.write_api_response(data)

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        action = self.get_argument('action')
        if action == 'change_coupon_group':
            coupon_id = int(self.get_body_argument('coupon_id'))
            coupon_group_id = int(self.get_body_argument('coupon_group_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_coupons SET coupongroup_id=$1 WHERE ID=$2;" % self.eg_hosttable_prefix
                    await connection.execute(q, coupon_group_id, coupon_id)
            self.write_api_response(1)


class CronServicesList(BaseHandler):
    '''
    Purpose of this Handler is to perform database related operation for cronservice running in upstream broadcaster,
    as spawning a new connection pool for upstream braoadcaster wasn't the ideal practice.
    '''
    @privdomainauthenticated
    async def get(self):
        API_KEY = self.get_argument('api_key', None)

        if API_KEY != os.getenv('UPSTREAM_KEY'):
            return self.write_api_response("", False, "Not Authenticated")

        action = self.get_argument('action', None)

        if action == 'getlist': # Logic to fetch list of cron_service and return it in API response
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT * FROM eg_cron_services;"
                res = await connection.fetch(q)
            data = [{'ID':x['id'], 'first_run_time': str(x['first_run_time']), 'time_interval':x['time_interval'], 'last_executed': x['last_executed'] if x['last_executed'] == None else str(x['last_executed']), 'script':x['script']} for x in res]
            return self.write_api_response(data)


    @privdomainauthenticated
    async def post(self):
        # Updates last_executed time of the given cron_service with current date time
        API_KEY = self.get_argument('api_key', None)

        if API_KEY != os.getenv('UPSTREAM_KEY'):
            return self.write_api_response("", False, "Not Authenticated")

        action = self.get_argument('action', None)
        update_exec_data = escape.json_decode(self.request.body)
        status = update_exec_data.get('status', '0') # status 0 means cron started

        if action == 'update_exec_time':
            cron_id = update_exec_data.get('cron_id', None)
            cron_log_id = update_exec_data.get('cron_log_id', None)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    if status == '0': # status 0 means cron has started executing hence updating last_executed time and inserting the log
                        q = "UPDATE eg_cron_services SET last_executed = NOW() WHERE ID = $1;"
                        await connection.execute(q, cron_id)
                        q = "INSERT INTO eg_cron_services_log (cron_id, cron_status, date_created) VALUES($1, 0, NOW()) RETURNING ID;"
                        new_cron_log_id = await connection.fetchval(q, cron_id)
                        response_ds = dict()
                        response_ds['cron_log_id'] = new_cron_log_id
                        return self.write_api_response(response_ds)
                    else: # Updating cron_log status is status is not 0
                        q = "UPDATE eg_cron_services_log SET cron_status = $1 WHERE ID = $2;"
                        await connection.execute(q, int(status), cron_log_id)
                        return self.write_api_response(1)

class AndroidAppMetrics(BaseHandler):
    @userLevel8
    async def get(self):
        action=self.get_argument('action',None)
        
        if action==None:
            self.render("admin/app_metric_data/home_page.html")
        
        elif action=='add_csv':
            self.render("admin/app_metric_data/android_app_metrics.html")
        
        elif action=='view_data':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT MAX(date_created)::TEXT AS last_upload_date FROM eg_android_app_metrics;"
                last_upload_date = await connection.fetchval(q)
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, EAAM.package_name, EAAM.active_installs, EAAM.new_google_play_rating, EAAM.status, EAAM.version_name, EAAM.version_code, EAAM.publishing_account, EAAM.last_update::TEXT
                    FROM eg_android_app_metrics AS EAAM
                    LEFT JOIN eg_android_app_packages AS EAAP ON EAAM.package_name = EAAP.package_name
                    LEFT JOIN eg_exams AS L2 ON L2.ID = EAAP.l2_id
                    LEFT JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    LEFT JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    ORDER BY EAAM.last_update, EAAM.package_name DESC;
                    '''
                res = await connection.fetch(q)
            response_ds = {
                'last_upload_date': last_upload_date,
                'data': [[_['l0_name'], _['l1_name'], _['l2_name'], _['package_name'], _['active_installs'], _['new_google_play_rating'], _['status'], _['version_name'], _['version_code'], _['publishing_account'], _['last_update']] for _ in res]
            }
            self.write_api_response(response_ds)

    @userLevel6
    async def post(self):
        action = self.get_argument('action', None)
        
        if action =='insert_into_db':
            data = escape.json_decode(self.request.body)

            for single_app in data:
                single_app[7] = datetime.strptime(single_app[7], "%b %d, %Y")
            
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_android_app_metrics (package_name, active_installs, new_google_play_rating, status, version_name, version_code, publishing_account, last_update)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                        ON CONFLICT (package_name)
                        DO UPDATE SET active_installs=$2, new_google_play_rating=$3, status=$4, version_name=$5, version_code=$6, publishing_account=$7, last_update=$8, date_created=now() AT TIME ZONE 'UTC';
                        '''
                    await connection.executemany(q, data)
            self.write_api_response(1)
 

class LocalServiceDownloadTestConfigData(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        action = self.get_argument('action')
        if action == 'get_exam_data':
            l2_id = int(self.get_argument('l2_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L3.section_name AS l3_name, L4.section_name AS l4_name, L5.test_name AS l5_name, L5.ID as l5_id
                    FROM eg_sections AS L3
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID=L3.ID
                    INNER JOIN eg_sections AS L4 ON L3.ID=L4.parent_id
                    INNER JOIN eg_tests AS L5 ON L5.section_id=L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    WHERE L3.exam_id=$1 AND ETM.visibility=9
                    ORDER BY l3_name, l4_name, l5_name;
                    ''' % self.eg_hosttable_prefix

                res = await connection.fetch(q, l2_id)
            data = [(_['l3_name'], _['l4_name'], _['l5_name'], _['l5_id']) for _ in res]
            return self.write_api_response(data)

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        action = self.get_argument('action')

        if action == 'generate_zip_file':
            def zipFileUtil(src_file, out_file):
                # Function responsible for zipping
                with ZipFile(out_file, 'w', compression=ZIP_DEFLATED) as zip:
                    zip.write(src_file) 

            l5_ids = escape.json_decode(self.request.body)

            session_name = uuid4().hex[:10]
            current_session_path = os.path.join(os.getenv('TEMP_DUMP_FOLDER'), session_name)
            zip_file_path = current_session_path + '.zip'

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS l4_name,
                           L5.ID AS l5_id, L5.test_name AS l5_name, L5.qdata, L5.answer, ETM.lang_supported
                    FROM eg_exams AS L2
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L5.ID = ANY($1::int[]);
                    '''
                l5_nodes_data = await connection.fetch(q, l5_ids)

                # Create a record of user who has downloaded the file.
                q = "INSERT INTO eg_tracking_download_test_docx_data (user_id, l5_ids, l5_count) VALUES($1, $2, $3);"
                await connection.execute(q, self.current_user, escape.json_encode(l5_ids), len(l5_ids))

            json_data_str = escape.json_encode(list(map(lambda row: dict(row), l5_nodes_data)))
            with open(current_session_path, 'w') as f:
                f.write(json_data_str)

            await IOLoop.current().run_in_executor(None, zipFileUtil, current_session_path, zip_file_path)

            # Delete source directory
            os.remove(current_session_path)
            # Get zip file path with 'zip' extension
            self.write_api_response(zip_file_path)


class AndroidSocialLoginCredentials(BaseHandler):
    @privdomainauthenticated
    @salesTeam
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("admin/android_social_login.html")

        if action == 'show_app_packages_of_missing_social_logins':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, package_name, social_signin_credentials FROM eg_android_app_packages WHERE
                    social_signin_credentials IS NULL OR 
                    social_signin_credentials->>'fb_app_id' = '' OR social_signin_credentials->>'google_client_id' = '' OR 
                    NOT social_signin_credentials ? 'google_client_id' OR NOT social_signin_credentials ? 'fb_app_id';
                    '''
                result = await connection.fetch(q)
                
                response_ds =[]
                for res in result:
                    current_login_status = {}
                    social_signin_credentials = res['social_signin_credentials']
                    if social_signin_credentials is None:
                        current_login_status = {
                            'fb': False,
                            'google': False
                        }
                    else:
                        social_signin_credentials = escape.json_decode(social_signin_credentials)
                        # Checking whether fb_app_id present and is empty
                        current_login_status['fb'] = social_signin_credentials.get('fb_app_id', '') != ''
                        # Checking whether google_client_id is present and is empty
                        current_login_status['google'] = social_signin_credentials.get('google_client_id', '') != ''
                    response_ds.append([res['id'], res['package_name'], current_login_status])
                return self.write_api_response(response_ds)

    @privdomainauthenticated
    @salesTeam
    async def post(self):
        action = self.get_argument("action")

        if action == 'update_missing_login_credentials':
            package_id = int(self.get_body_argument('package_id'))
            google_key = self.get_body_argument('google_key')
            fb_key = self.get_body_argument('fb_key')
            fb_app_id = self.get_body_argument('fb_app_id', None)
            fb_app_secret = self.get_body_argument('fb_app_secret', None)
            google_client_id = self.get_body_argument('google_client_id', None)
            
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT social_signin_credentials FROM eg_android_app_packages WHERE ID = $1;"
                social_signin_credentials = await connection.fetchval(q, package_id)
            social_signin_credentials = escape.json_decode(social_signin_credentials) if social_signin_credentials else dict()

            # For facebook login type
            if fb_key == 'false':
                social_signin_credentials['fb_app_id'] = fb_app_id
                social_signin_credentials['fb_app_secret'] = fb_app_secret
            # For google login type
            if google_key == 'false':
                social_signin_credentials['google_client_id'] = google_client_id

            social_signin_credentials = escape.json_encode(social_signin_credentials)
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_android_app_packages 
                        SET social_signin_credentials = $1
                        WHERE ID = $2;
                        '''
                    await connection.execute(q, social_signin_credentials, package_id)
                    
            self.write_api_response(1)

        elif action == 'download_apps_with_missing_social_signin':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT package_name, social_signin_credentials FROM eg_android_app_packages;"
                results = await connection.fetch(q)

            data = dict()
            for res in results:
                current_app_status, social_signin_credentials = [], res['social_signin_credentials']
                if social_signin_credentials is None:
                    current_app_status.extend(['facebook', 'google'])
                else:
                    social_signin_credentials = escape.json_decode(social_signin_credentials)
                    # Checking whether fb_app_id and fb_app_secret is present and is not empty
                    if not("fb_app_id" in social_signin_credentials and len(social_signin_credentials["fb_app_id"]) > 0 and "fb_app_secret" in social_signin_credentials and len(social_signin_credentials["fb_app_secret"]) > 0):
                        current_app_status.append('facebook')
                    # Checking whether google_client_id is present and is not empty
                    if not("google_client_id" in social_signin_credentials and len(social_signin_credentials["google_client_id"]) > 0):
                        current_app_status.append('google')

                if len(current_app_status) > 0:
                    data[res['package_name']] = current_app_status

            filename = "apps_with_missing_social_credentials.json"
            filedata = escape.json_encode(data)
            response_ds = {'filename': filename, 'filedata': filedata, 'apps_count': len(data)}
            self.write_api_response(response_ds)

        elif action == 'update_social_login_credentials':
            social_login_type = self.get_body_argument('social_login_type')
            if social_login_type not in ['facebook', 'google']:
                return self.write_api_response("", False, "Invalid social_login_type")

            json_package_data_keys = escape.json_decode(self.get_body_argument('filedata'))

            # STEP 1: Add packages if they don't already exist in database
            async with self.settings['pool'].acquire() as connection:
                # Get all the packages from DB that are mentioned in JSON
                q = "SELECT * FROM eg_android_app_packages WHERE package_name = ANY($1);"
                results = await connection.fetch(q, json_package_data_keys.keys())
                db_packages_mapping = {row['package_name']: row for row in results}

                # Insert package which don't exist in DB but exists in JSON
                for pname in json_package_data_keys.keys():
                    if pname not in db_packages_mapping:
                        async with connection.transaction():
                            q = "INSERT INTO eg_android_app_packages(package_name) VALUES($1);"
                            await connection.execute(q, pname)

            # STEP 2: Update social login keys
            async with self.settings['pool'].acquire() as connection:
                # Get latest "db_packages_mapping" data
                q = "SELECT * FROM eg_android_app_packages WHERE package_name = ANY($1);"
                results = await connection.fetch(q, json_package_data_keys.keys())
                db_packages_mapping = {row['package_name']: row for row in results}

                # Update entries based on file
                data_ds_rows = []
                for pname, file_json_data in json_package_data_keys.items():
                    db_social_signin_credentials = db_packages_mapping[pname]['social_signin_credentials']

                    # Verify DB JSON: "social_signin_credentials"
                    if not db_social_signin_credentials:
                        db_social_signin_credentials = dict()
                    else:
                        db_social_signin_credentials = escape.json_decode(db_social_signin_credentials)

                    if social_login_type == 'facebook':
                        # Facebook
                        db_social_signin_credentials['fb_app_id'] = file_json_data['fb_app_id']
                        db_social_signin_credentials['fb_app_secret'] = file_json_data['fb_app_secret']
                    elif social_login_type == 'google':
                        # Google
                        db_social_signin_credentials['google_client_id'] = file_json_data

                    # Update DS
                    db_social_signin_credentials = escape.json_encode(db_social_signin_credentials)
                    data_ds_rows.append([db_social_signin_credentials, pname])

                # Update DB
                async with connection.transaction():
                    q = "UPDATE eg_android_app_packages SET social_signin_credentials=$1 WHERE package_name=$2;"
                    await connection.executemany(q, data_ds_rows)

            return self.write_api_response(1)

class LocalServiceOperation(BaseHandler):
    '''
    This handler manages local Service Operations
    '''
    async def get(self):
        LOCALSERVICE_KEY = os.getenv('LOCALSERVICE_KEY')
        API_KEY = self.get_argument('API_KEY', None)

        if API_KEY != LOCALSERVICE_KEY:
            return self.write_api_response('', False, 'UnAuthorized')

        action = self.get_argument('action', None)

        if action == 'get_client_url_from_client_id':
            client_id = self.get_argument('client_id', None)
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT fqdn FROM eg_whitelabel_clients WHERE id = $1'
                fqdn = await connection.fetchval(q, int(client_id))
                if fqdn is None:
                   return self.write_api_response('', False, 'client not found')
                else:
                    response_ds = {'url':fqdn}
                    return self.write_api_response(response_ds)

        elif action == 'get_client_id_from_search_term':
            search_term = self.get_argument('search_term')
            if len(search_term) < 5:
                return self.write_api_response("", False, "There should be atleaset 5 characters in the serach")
            else:
                search_term = "%%%s%%" % search_term

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EWC.ID, EWC.fqdn, EWCA.meta_value
                    FROM eg_whitelabel_clients AS EWC
                    INNER JOIN eg_whitelabel_client_meta AS EWCA ON EWC.ID = EWCA.client_id
                    WHERE EWCA.meta_key='name_brand' AND (EWCA.meta_value ILIKE $1 or EWC.fqdn ILIKE $1)
                    ORDER BY EWC.ID;
                    '''
                db_result = await connection.fetch(q, search_term)
            response_ds = [[_['meta_value'], _['fqdn'], _['id']] for _ in db_result]
            return self.write_api_response(response_ds)

        elif action == 'get_l0_id_from_l2_id':
            # TODO: This API was being used in the app-generator service. However usage of this API has been removed from there. Now just it has to be verified from Android team in case they might be using it from within the app, and if not this action can be removed.
            l2_id = self.get_argument('l2_id', None)

            if l2_id is None:
                return self.write_api_response('', False, 'l2_id is required')

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.id AS L0 FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON (L1.parent_id = L0.id)
                    INNER JOIN eg_exams AS L2 ON (L2.parent_id = L1.id)
                    WHERE L2.id=$1
                    '''
                l0_id = await connection.fetchval(q, int(l2_id))
                if l0_id is None:
                   return self.write_api_response('', False, 'l0 not found')
                else:
                    response_ds = {'l0_id':l0_id}
                    return self.write_api_response(response_ds)
        self.write_api_response('', False, 'Invalid action')


    async def post(self):
        LOCALSERVICE_KEY = os.getenv('LOCALSERVICE_KEY')
        API_KEY = self.get_argument('API_KEY', None)

        if API_KEY != LOCALSERVICE_KEY:
            return self.write_api_response('', False, 'UnAuthorized')

        action = self.get_argument('action', None)

        if action == 'update_app_link':
            link_type = self.get_body_argument('link_type', None)
            app_link = self.get_body_argument('app_link', None)

            '''
            link_type play_store contains the live link of the app.
            link_type temp_link contains the temporary link of apk uploaded in DropBox.
            '''
            if link_type == 'play_store' or link_type == 'temp_link': # checking whether given link_type is among the allowed link_type
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key='app_links'";
                        app_links_data = await connection.fetchval(q, self.eg_hosttable_prefix)
                        # app link data is not present
                        if app_links_data is None:
                            app_links_data = {
                                link_type : app_link
                            }
                            q = "INSERT INTO eg_whitelabel_client_meta (client_id, meta_key, meta_value) VALUES($1, 'app_links', $2)"
                            await connection.execute(q, self.eg_hosttable_prefix, escape.json_encode(app_links_data))
                        else: # app link data already present need to update the old value
                            app_links_json = escape.json_decode(app_links_data)
                            app_links_json[link_type] = app_link
                            q = "UPDATE eg_whitelabel_client_meta SET meta_value = $1 WHERE meta_key = 'app_links' AND client_id = $2"
                            await connection.execute(q, escape.json_encode(app_links_json), self.eg_hosttable_prefix)
                        return self.write_api_response(1)
            else:
                return self.write_api_response('', False, 'link_type not correct')


class ajaxToggleGoogleBilling(BaseHandler):
    '''
    This handler enable/disable google billing in apps
    '''
    @privdomainauthenticated
    @userLevel5
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("admin/toggle_google_billing.html")
        elif action == 'get_data':
            page = int(self.get_argument('page', 1))
            search = self.get_argument('search', None)
            
            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page

            optional_q, optional_q_args = [], []
            if search:
                search = await self.sanitize_input(search)
                q = 'WHERE package_name ILIKE $1'
                search = '%{0}%'.format(search)
                optional_q.append(q); optional_q_args.append(search)

            # Merge the cases
            optional_q = ''.join(optional_q)
            
            response_ds = list()
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT COUNT(1) FROM eg_android_app_packages %s;' % optional_q
                total_apps_count = await connection.fetchval(q, *optional_q_args)

                q = 'SELECT ID, package_name, active_google_billing FROM eg_android_app_packages %s ORDER BY active_google_billing DESC, package_name LIMIT %s OFFSET %s;' % (optional_q, max_items_per_page, offset)
                res = await connection.fetch(q, *optional_q_args)
            response_ds = {
                'total_apps': total_apps_count,
                'app_data': [[_['id'],  _['package_name'], _['active_google_billing']] for _ in res]
            }
            return self.write_api_response(response_ds)
        else:
            return self.write_api_response('', False, 'Invalid request')

    @privdomainauthenticated
    @userLevel5
    async def post(self):
        app_id = int(self.get_body_argument('app_id'))

        # Update key in database
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_android_app_packages SET active_google_billing = NOT active_google_billing WHERE ID=$1;"
                await connection.execute(q, app_id)

        # Return response
        self.write_api_response(1)


class ajaxToggleCurrentAffairs(BaseHandler):
    '''
    This handler enable/disable current affairs in app
    '''
    @privdomainauthenticated
    @techTeam
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            self.render("admin/toggle_current_affairs.html")
        elif action == 'get_data':
            page = int(self.get_argument('page', 1))
            search = self.get_argument('search', None)

            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page

            optional_q, optional_q_args = [], []
            if search:
                search = await self.sanitize_input(search)
                q = 'WHERE package_name ILIKE $1'
                search = '%{0}%'.format(search)
                optional_q.append(q); optional_q_args.append(search)

            # Merge the cases
            optional_q = ''.join(optional_q)

            response_ds = list()
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT COUNT(1) FROM eg_android_app_packages %s;' % optional_q
                total_apps_count = await connection.fetchval(q, *optional_q_args)

                q = 'SELECT ID, package_name, active_current_affairs FROM eg_android_app_packages %s ORDER BY active_current_affairs DESC, package_name LIMIT %s OFFSET %s;' % (optional_q, max_items_per_page, offset)
                res = await connection.fetch(q, *optional_q_args)
            response_ds = {
                'total_apps': total_apps_count,
                'app_data': [[_['id'],  _['package_name'], _['active_current_affairs']] for _ in res]
            }
            return self.write_api_response(response_ds)
        else:
            return self.write_api_response('', False, 'Invalid request')

    @privdomainauthenticated
    @techTeam
    async def post(self):
        app_id = int(self.get_body_argument('app_id'))

        # Update key in database
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_android_app_packages SET active_current_affairs = NOT active_current_affairs WHERE ID=$1;"
                await connection.execute(q, app_id)

        # Return response
        self.write_api_response(1)


class mapAppPackagesToExams(BaseHandler):
    @userLevel6
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("admin/map_app_packages_to_exams.html")

        if action == "get_app_packages":
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, package_name
                    FROM eg_android_app_packages
                    WHERE l2_id IS NULL AND unpublished IS NOT TRUE
                    ORDER BY ID;
                    '''
                res = await connection.fetch(q)

            response_ds = dict()
            response_ds['paged_results'] = [( _['id'], _['package_name']) for _ in res]
            return self.write_api_response(response_ds)

    @userLevel6
    async def post(self):
        action = self.get_argument('action')
        if action == "map_app_package_to_l2_id":
            l2_id = int(self.get_body_argument('l2_id'))
            package_id = int(self.get_body_argument('package_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_android_app_packages SET l2_id=$1 WHERE ID=$2;"
                    await connection.execute(q, l2_id, package_id)
            self.write_api_response(1)


class QueLocationFromStringAndL4(BaseHandler):
    '''
    This is an expensive API call, and hence is nit made to be visible in admin panel as of now.
    Its selectively given to people who need it.

    Also its being used from careerbreeder as well. Hence "privdomainauthenticated" decorator is not added yet.
    '''
    @userLevel8
    async def get(self):
        action = self.get_argument('action', None)
        if action is None:
            return self.render("admin/que_location_from_l4_and_string.html")

    @userLevel8
    async def post(self):
        action = self.get_argument('action')

        if action == 'get_question_data_by_location':
            L5_id = int(self.get_body_argument('l5_id'))
            L5_Section = self.get_body_argument('sec_id')
            q_no = int(self.get_body_argument('q_no'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id, L3.ID AS l3_id, L4.ID AS l4_id, L5.ID AS l5_id,
                           L5.test_name AS l5_name, L5.qdata, L5.answer, ETM.lang_supported
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L5.ID = $1 AND L4.origin_wl_id = $2 AND ETM.origin_wl_id = $2;
                    ''' % self.eg_hosttable_prefix
                l5_node = await connection.fetchrow(q, L5_id, self.eg_hosttable_prefix)

            qdata = escape.json_decode(l5_node['qdata'])
            answer = escape.json_decode(l5_node['answer'])

            response_ds = None
            for sec_node in qdata['sec_details']:
                if sec_node['sec_id'] != L5_Section:
                    continue
                que_node = sec_node['sec_questions'][q_no]

                cookie_location_data = [l5_node['l0_id'], l5_node['l1_id'], l5_node['l2_id'], l5_node['l3_id'], l5_node['l4_id'], l5_node['l5_id'], sec_node['sec_id']]
                que_data = [que_node['que'], answer[sec_node['sec_id']][que_node['qid']]]
                human_read_location_data = [l5_node['l5_name'], sec_node['sec_name'], str(q_no+1)]
                response_ds = [cookie_location_data, que_data, human_read_location_data, q_no+1]
                break

            if response_ds:
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid question data")

        elif action == 'get_question_data_by_search_string':
            search_mode = int(self.get_body_argument('mode'))

            # Below string changes as per the search mode so that the same DB query can be used
            section_q_string, section_id = None, None

            if search_mode == 0:
                # Serach within all the L5s in the provided L4
                section_id = int(self.get_body_argument('l4_id'))
                section_q_string = "L4.ID"
            elif search_mode == 1:
                # Serach within all the L4s in the provided L3
                section_id = int(self.get_body_argument('l3_id'))
                section_q_string = "L3.ID"
            else:
                return self.write_api_response("", False, "Invalid search mode")

            que_search_string = self.get_body_argument('que_search_string').strip()

            if len(que_search_string) < 20:
                return self.write_api_response("", False, "Search text length less than 20 characters is not allowed!")

            # Currently we are limiting the search to only English, because direct Unicode character search is not tested yet.
            # Also because this is an imprompt need, hence not too much of time is invested
            lang_code = '1'

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id, L3.ID AS l3_id, L4.ID AS l4_id, L5.ID AS l5_id,
                           L4.section_name AS l4_name, L5.test_name AS l5_name, L5.qdata, L5.answer, ETM.lang_supported
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE %s = $1
                    AND L4.origin_wl_id = $2 AND ETM.origin_wl_id = $2
                    ORDER BY L3.ID, L4.ID, L5.ID;
                    ''' % (self.eg_hosttable_prefix, section_q_string)
                l5_nodes_array = await connection.fetch(q, section_id, self.eg_hosttable_prefix)

            search_insight = []
            for l5_node in l5_nodes_array:
                qdata = escape.json_decode(l5_node['qdata'])
                answer = escape.json_decode(l5_node['answer'])
                lang_supported = escape.json_decode(l5_node['lang_supported'])
                if lang_code not in lang_supported:
                    continue

                for sec_node in qdata['sec_details']:
                    sec_name = sec_node['sec_name'][lang_code]
                    for idx_que, que_node in enumerate(sec_node['sec_questions']):
                        q_string = que_node['que'][lang_code]['q_string']
                        if 'pid' in que_node:
                            q_string = '%s%s' % (q_string, sec_node['passages'][que_node['pid']][lang_code])
                        opt_string = ' '.join(que_node['que'][lang_code]['q_option'])
                        ans_handle = answer[sec_node['sec_id']][que_node['qid']][lang_code]
                        explanation_string = ans_handle[1]

                        if (que_search_string in q_string) or (que_search_string in opt_string) or (que_search_string in explanation_string):
                            cookie_location_data = [l5_node['l0_id'], l5_node['l1_id'], l5_node['l2_id'], l5_node['l3_id'], l5_node['l4_id'], l5_node['l5_id'], sec_node['sec_id']]
                            que_data = [que_node['que'][lang_code], ans_handle]
                            if search_mode == 0:
                                human_read_location_data = [l5_node['l5_name'], sec_name, str(idx_que+1)]
                            elif search_mode == 1:
                                human_read_location_data = [l5_node['l4_name'], l5_node['l5_name'], sec_name, str(idx_que+1)]
                            search_insight.append((cookie_location_data, que_data, human_read_location_data, idx_que+1))

            self.write_api_response(search_insight)


class OpenDuplicateFreshdeskTickets(BaseHandler):
    @userLevel8
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render('admin/duplicate_freshdesk_tickets.html')
        
        elif action == 'get_data':
            test_id = self.get_argument("test_id", None)
            sec_id = await self.sanitize_input(self.get_argument("sec_id", None))
            q_id = await self.sanitize_input(self.get_argument("qid", None))
            freshdesk_ticket_id = self.get_argument('freshdesk_ticket_id', None)

            async with self.settings['pool'].acquire() as connection:
                response_ds = {}  
                if freshdesk_ticket_id:
                    q = "SELECT test_id, sec_id, q_id FROM eg_%s_report_question WHERE freshdesk_ticket_id=$1;" % self.eg_hosttable_prefix
                    test_details = await connection.fetchrow(q, int(freshdesk_ticket_id))
                    if test_details is None:
                        return self.write_api_response(response_ds)
                else:
                    test_details = {
                        'test_id': int(test_id),
                        'sec_id': sec_id,
                        'q_id': q_id
                    }   

                q = "SELECT ID FROM eg_whitelabel_clients;"
                clients = await connection.fetch(q)
                qft = '''
                    SELECT ERQ.freshdesk_ticket_id, EFTI.date_created::TEXT
                    FROM eg_%s_report_question AS ERQ
                    INNER JOIN eg_freshdesk_ticket_insight AS EFTI ON EFTI.freshdesk_ticket_id=ERQ.freshdesk_ticket_id
                    WHERE EFTI.freshdesk_ticket_status=2 AND ERQ.test_id=%s AND sec_id='%s' AND ERQ.q_id = '%s'
                    '''
                qft1 = [qft % (cl['id'], test_details['test_id'], test_details['sec_id'], test_details['q_id']) for cl in clients]
                q = " UNION ".join(qft1)
                q += ' ORDER BY date_created DESC;'
                result = await connection.fetch(q)
            if result:
                response_ds = {
                    'test_id': test_details['test_id'],
                    'sec_id': test_details['sec_id'],
                    'q_id': test_details['q_id'],
                    'freshdesk_details': []
                }
                for res in result:
                    response_ds['freshdesk_details'].append([res['freshdesk_ticket_id'], res['date_created']])
            return self.write_api_response(response_ds)
        
        else:
            return self.write_api_response("", False, "Invalid request!")


class DuplicateQuestionReport(BaseHandler):
    @userLevel7
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            self.render('admin/duplicate_question_report.html')

    @userLevel7
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'download_report':
            def runInCmd(row_ids, level):
                # Generate token for json file
                token = uuid4().hex
                # Run this services in seperate process to prevent resources
                cmd = ['python', 'handlers/services/detect_duplictes.py', str(row_ids), str(level), str(self.eg_hosttable_prefix), str(token)]
                subprocess.Popen(cmd).communicate()
                return token

            level = int(self.get_body_argument("level"))
            row_ids_array = escape.json_decode(self.get_body_argument("row_ids_array"))
            process_count_key = 'check_duplicate_que_proc_count'
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = $1 AND origin_wl_id = $2"
                check_duplicate_que_proc_count = await connection.fetchval(q, process_count_key, self.eg_hosttable_prefix)

            check_duplicate_que_proc_count = int(check_duplicate_que_proc_count) if check_duplicate_que_proc_count else 0
            if check_duplicate_que_proc_count > 2:                      # Maximun 2 process can run at a time
                return self.write_api_response('', False, "Server busy, Please try after few second")
 
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_cached_data_per_portal(key_name, key_value, origin_wl_id, last_update_date)
                        VALUES($1, $2, $3, NOW())
                        ON CONFLICT(origin_wl_id, key_name)
                        DO UPDATE  SET last_update_date=NOW(), key_value = $2;
                        '''
                    await connection.execute(q, process_count_key, str(check_duplicate_que_proc_count), self.eg_hosttable_prefix)

            output = await IOLoop.current().run_in_executor(None, runInCmd, row_ids_array, level)
            check_duplicate_que_proc_count -= 1

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_cached_data_per_portal SET last_update_date=NOW(), key_value = $1 WHERE key_name = $2"
                    await connection.execute(q, str(check_duplicate_que_proc_count), process_count_key)

            json_file_path = "%s/%s.json" % (os.getenv('TEMP_DUMP_FOLDER'), output)

            # Open save json file to send csv data of duplicate questions
            with open(json_file_path, 'r') as f:
                response_ds = escape.json_decode(f.read())
            
            os.remove(json_file_path)

            # Tracking Duplicate Question report activities
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "INSERT INTO eg_tracking_duplicate_question_report_activities (user_id, level, level_ids, duplicate_count) VALUES ($1, $2, $3, $4)"
                    await connection.execute(q, self.current_user, level, escape.json_encode(row_ids_array), int(response_ds['duplicates_count']))

            return self.write_api_response(response_ds)
        else:
            return self.write_api_response("", False, "Invalid action")


class UpdateUserAccessLevel(BaseHandler):
    '''
    This handler is responsible for user's access level changes
    '''
    @privdomainauthenticated
    @techManager
    async def get(self):
        return self.render('admin/update_user_access_level.html')

    @privdomainauthenticated
    @techManager
    async def post(self):
        origin_wl_id = int(self.get_body_argument('wl_client_id'))
        user_email = await self.sanitize_input(self.get_body_argument('user_email'))
        access_level = int(self.get_body_argument('access_level'))
        if access_level < 0 or access_level > 10:
            return self.write_api_response('', False, "Invalid access level!")

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = 'SELECT ID FROM eg_%s_users WHERE user_email = $1;' % origin_wl_id
                user_id = await connection.fetchval(q, user_email)
                if not user_id:
                    return self.write_api_response('', False, 'User does not exists!')

                q = 'UPDATE eg_%s_users SET access_level = $1 WHERE ID = $2;' % origin_wl_id
                await connection.execute(q, access_level, user_id)

                # Delete any pre-existing token for that user
                q = "DELETE FROM eg_%s_login_session WHERE user_id = $1;" % origin_wl_id
                await connection.execute(q, user_id)
        
        return self.write_api_response(1)


class SwitchPackageRefundPayment(BaseHandler):
    @privdomainauthenticated
    @techManager
    async def get(self):
        action = self.get_argument('action', None)
        return self.render('admin/switch_package_refund_transaction.html', action=action)

    @privdomainauthenticated
    @techManager
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'switch_package':
            origin_wl_client_id = int(self.get_body_argument('wl_client_id'))
            new_package_id = int(self.get_body_argument('new_package_id'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            txn_id = await self.sanitize_input(self.get_body_argument('txn_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_%s_payment_transactions 
                        SET package_id=$1 
                        WHERE txnid=$2 AND user_id = (
                            SELECT ID FROM eg_%s_users WHERE user_email=$3
                        ) RETURNING ID;
                        ''' % (origin_wl_client_id, origin_wl_client_id)
                    transaction_id = await connection.fetchval(q, new_package_id, txn_id, user_email)
                    q = 'UPDATE eg_%s_user_id_package_map SET package_id=$1 WHERE transaction_id=$2;' % origin_wl_client_id
                    await connection.execute(q, new_package_id, transaction_id)
            
            return self.write_api_response(1)

        elif action == 'refund_transaction':
            origin_wl_client_id = int(self.get_body_argument('wl_client_id'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            txn_id = await self.sanitize_input(self.get_body_argument('txn_id'))
            gateway_txnid = ''

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'SELECT ID FROM eg_affiliate_client_revenue_relationship WHERE currently_active AND origin_wl_id = $1;'
                    client_revenue_relationship_id = await connection.fetchval(q, origin_wl_client_id)
                    if client_revenue_relationship_id:
                        return self.write_api_response('', False, 'T+2 is enabled for this client.')
                    
                    q = '''
                        SELECT PT.ID AS transaction_id, PT.gateway_txnid, PT.user_id, PT.coupon_id
                        FROM eg_%s_payment_transactions AS PT
                        WHERE txnid = $1 AND user_id = (
                            SELECT ID FROM eg_%s_users WHERE user_email = $2
                        );
                        ''' % (origin_wl_client_id, origin_wl_client_id)
                    db_result_transaction_details = await connection.fetchrow(q, txn_id, user_email)
                    if not db_result_transaction_details:
                        return self.write_api_response('', False, 'Invalid transaction data!')
                    
                    gateway_txnid = db_result_transaction_details['gateway_txnid']

                    q = 'DELETE FROM eg_%s_user_id_package_map WHERE user_id = $1 AND transaction_id = $2;' % origin_wl_client_id
                    await connection.execute(q, db_result_transaction_details['user_id'], db_result_transaction_details['transaction_id'])
                    q = 'DELETE FROM all_wl_client_payment_transactions WHERE local_primary_key = $1 AND origin_wl_id = $2;'
                    await connection.execute(q, db_result_transaction_details['transaction_id'], origin_wl_client_id)
                    q = 'DELETE FROM eg_%s_payment_transactions WHERE ID = $1;' % origin_wl_client_id
                    await connection.execute(q, db_result_transaction_details['transaction_id'])

                    if db_result_transaction_details['coupon_id'] is not None:
                        # Undo the coupon usage
                        q = 'UPDATE eg_%s_coupons SET activation_count = activation_count - 1 WHERE ID = $1;' % origin_wl_client_id
                        await connection.execute(q, db_result_transaction_details['coupon_id'])
            
            return self.write_api_response(gateway_txnid)

        else:
            return self.write_api_response('', False, 'Invalid Request!')


class QUEnQCAnalytics(BaseHandler):
    ''' This Handler is responsible for the two api request and generate the report in csv format in specific given time
        1st- Question insert delete analytics
        2nd- Question qc analytics
    '''
    @privdomainauthenticated
    @userLevel6
    def get(self):
        return self.render("admin/que_and_qc_analytics.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        action = self.get_argument("action")
        origin_wl_client_id = int(self.get_body_argument('client_id'))
        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        from_date = datetime.strptime(from_date, "%Y-%m-%d %I:%M:%S %p").replace(tzinfo=tz.gettz('Asia/Kolkata')).astimezone(tz.gettz('UTC'))
        to_date = datetime.strptime(to_date, "%Y-%m-%d %I:%M:%S %p").replace(tzinfo=tz.gettz('Asia/Kolkata')).astimezone(tz.gettz('UTC'))
        diff_in_days = to_date - from_date
        
        if action == "question_insert_delete_analytics":
            if diff_in_days.days > 30:
                return self.write_api_response("", False, "Maximum report should be 31 days")
              
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT U.ID as user_id, U.user_name, ET.test_name, QIA.editing, QIA.date_created
                    FROM eg_%s_question_input_analytics AS QIA
                    INNER JOIN eg_%s_users AS U ON U.ID = QIA.user_id
                    INNER JOIN eg_tests AS ET ON ET.ID = QIA.test_id
                    WHERE QIA.date_created BETWEEN $1 AND $2
                    ORDER BY QIA.date_created;
                    ''' % (origin_wl_client_id, origin_wl_client_id)
                res = await connection.fetch(q, from_date, to_date)
                
                q = '''
                    SELECT U.ID AS user_id, U.user_name, ET.test_name, COUNT(1) AS question_pass_count
                    FROM eg_%s_question_question_pass_tracking AS QQPT
                    INNER JOIN eg_%s_users AS U ON U.ID = QQPT.qp_user_id
                    INNER JOIN eg_tests AS ET ON ET.ID = QQPT.test_id
                    WHERE QQPT.status AND QQPT.qp_date BETWEEN $1 AND $2
                    GROUP BY (U.ID, ET.test_name)
                    ORDER BY U.ID;
                    ''' % (origin_wl_client_id, origin_wl_client_id)
                question_pass_data = await connection.fetch(q, from_date, to_date)
            
            user_insight = dict()
            for ins in res:
                uid = ins['user_id']
                if uid not in user_insight:
                    user_insight[uid] = {
                        'name': ins['user_name'].title(),
                        'test_names': set(),
                        'edited': 0,
                        'inserted': 0,
                        'question_pass': 0
                    }
                user_insight[uid]['test_names'].add(ins['test_name'])
                if ins['editing']:
                    user_insight[uid]['edited'] += 1
                else:
                    user_insight[uid]['inserted'] += 1
            
            if question_pass_data:
                for q_pass in question_pass_data:
                    uid = q_pass['user_id']
                    test_name_in_q_pass = q_pass['test_name']
                    if uid not in user_insight:
                        user_insight[uid]={
                            'name' : q_pass['user_name'].title(),
                            'test_names': set(),
                            'edited': 0,
                            'inserted': 0,
                            'question_pass': 0
                        }
                    if test_name_in_q_pass not in user_insight[uid]['test_names']:
                        user_insight[uid]['test_names'].add(test_name_in_q_pass)
                    user_insight[uid]['question_pass'] += q_pass['question_pass_count']
                    
            # Sort by username
            user_insight_reformed = []
            for uid, node in user_insight.items():
                test_names = ', '.join(sorted(list(node['test_names'])))
                user_insight_reformed.append([node['name'], test_names, node['edited'], node['inserted'], (node['question_pass'] + node['edited'] + node['inserted'])])
            user_insight_reformed.sort(key=lambda x: x[0])
            
            return self.write_api_response(user_insight_reformed)
        
        elif action == "question_qc_analytics":
            if diff_in_days.days > 30:
                return self.write_api_response("", False, "Maximum report should be 31 days")
                
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT U.ID AS user_id, U.user_name, ET.test_name, COUNT(1) AS question_pass_count
                    FROM eg_%s_question_question_pass_tracking AS QQPT
                    INNER JOIN eg_%s_users AS U ON U.ID = QQPT.qp_user_id
                    INNER JOIN eg_tests AS ET ON ET.ID = QQPT.test_id
                    WHERE QQPT.status AND QQPT.qp_date BETWEEN $1 AND $2
                    GROUP BY (U.ID, ET.test_name)
                    ORDER BY U.ID;
                    ''' % (origin_wl_client_id, origin_wl_client_id)
                question_pass_data = await connection.fetch(q, from_date, to_date)

                q = '''
                    SELECT U.ID AS qc_user_id, U.user_name AS qc_user_name, ET.test_name, UU.ID AS qc_review_user_id, UU.user_name AS qc_review_user_name, QQCT.qc_date, QQCT.qc_review_date
                    FROM eg_%s_question_quality_check_tracking AS QQCT
                    INNER JOIN eg_%s_users AS U ON U.ID = QQCT.qc_user_id
                    LEFT JOIN eg_%s_users AS UU ON UU.ID = QQCT.qc_review_user_id
                    INNER JOIN eg_tests AS ET ON ET.ID = QQCT.test_id
                    WHERE QQCT.status AND ( (QQCT.qc_date BETWEEN $1 AND $2) OR (QQCT.qc_review_date BETWEEN $1 AND $2) )
                    ORDER BY U.ID;
                    ''' % (origin_wl_client_id, origin_wl_client_id, origin_wl_client_id)
                qc_pass_data = await connection.fetch(q, from_date, to_date)

            user_insight = dict()
            for q_pass in question_pass_data:
                uid = q_pass['user_id']
                if uid not in user_insight:
                    user_insight[uid] = {
                        'name': None,
                        'question_pass_test_names': set(),
                        'question_pass': 0,
                        'qc_pass_test_names': set(),
                        'qc_pass': 0,
                        'qc_review_pass_test_names': set(),
                        'qc_review_pass': 0
                    }
                    user_insight[uid]['name'] = q_pass['user_name']
                user_insight[uid]['question_pass_test_names'].add(q_pass['test_name'])
                user_insight[uid]['question_pass'] += q_pass['question_pass_count']

            for qc_pass in qc_pass_data:
                uid = qc_pass['qc_user_id']
                review_user_id = qc_pass['qc_review_user_id']
                qc_date = datetime.strptime(datetime.strftime(qc_pass['qc_date'], '%Y-%m-%d %H:%M:%S.%f%z'), '%Y-%m-%d %H:%M:%S.%f%z')
                
                if qc_date >= from_date and qc_date <= to_date:
                    if uid not in user_insight:
                        user_insight[uid] = {
                            'name': None,
                            'question_pass_test_names': set(),
                            'question_pass': 0,
                            'qc_pass_test_names': set(),
                            'qc_pass': 0,
                            'qc_review_pass_test_names': set(),
                            'qc_review_pass': 0
                        }
                        user_insight[uid]['name'] = qc_pass['qc_user_name']
                    user_insight[uid]['qc_pass_test_names'].add(qc_pass['test_name'])
                    user_insight[uid]['qc_pass'] += 1
                
                if review_user_id:
                    qc_review_date = datetime.strptime(datetime.strftime(qc_pass['qc_review_date'], '%Y-%m-%d %H:%M:%S.%f%z'), '%Y-%m-%d %H:%M:%S.%f%z')
                    if qc_review_date >= from_date and qc_review_date <= to_date:
                        if review_user_id not in user_insight:
                            user_insight[review_user_id] = {
                                'name': None,
                                'question_pass_test_names': set(),
                                'question_pass': 0,
                                'qc_pass_test_names': set(),
                                'qc_pass': 0,
                                'qc_review_pass_test_names': set(),
                                'qc_review_pass': 0
                            }
                            user_insight[review_user_id]['name'] = qc_pass['qc_review_user_name']
                        user_insight[review_user_id]['qc_review_pass_test_names'].add(qc_pass['test_name'])
                        user_insight[review_user_id]['qc_review_pass'] += 1

            # Sort by username
            user_insight_reformed = []
            for uid, node in user_insight.items():
                qp_test_names = ', '.join(sorted(list(node['question_pass_test_names'])))
                qc_test_names = ', '.join(sorted(list(node['qc_pass_test_names'])))
                qc_review_test_names = ', '.join(sorted(list(node['qc_review_pass_test_names'])))
                user_insight_reformed.append([node['name'], qp_test_names, node['question_pass'], qc_test_names, node['qc_pass'], qc_review_test_names, node['qc_review_pass']])
            user_insight_reformed.sort(key=lambda x: x[0])
            
            return self.write_api_response(user_insight_reformed)


'''
This handler modify the solution of the question by adding suffix sentence and update in eg_tests table
'''
class UpdateTestAnswer(BaseHandler):
    @privdomainauthenticated
    @userLevel7
    async def get(self):
        return self.render('admin/add_correct_option_str.html')


    @privdomainauthenticated
    @userLevel7
    async def post(self):
        test_id = int(self.get_argument('test_id'))
        # Language codes to update test solution
        languages = ["1", "2"]
        # Update test solution details
        sentences_to_check = {
            "1": ['the correct answer', 'the correct option', "correct option is"],
            "2": ['अतः विकल्प (', ') सही है।']
        }
        sentence_to_add = {
            "1": 'Hence, the correct option is (%s).',
            "2": "अतः विकल्प (%s) सही है।"
        }
        # Tags to check at the end of solution string
        end_tags = ['</div>', '</p>', '<br/>', '<br>']

        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT ET.ID, ET.answer, ET.qdata FROM eg_tests AS ET WHERE ET.ID = $1;'
            test_data = await connection.fetchrow(q, test_id)

        if not test_data:
            return self.write_api_response("", False, "Data Not Found")

        answer_data = escape.json_decode(test_data['answer'])
        qdata = escape.json_decode(test_data['qdata'])

        # Arrange all qtmpl by sec_id and question id
        sec_qtml_wit_que_id = {}
        for sec_details in qdata['sec_details']:
            # Store qid and section name for section id
            sec_qtml_wit_que_id[sec_details['sec_id']] = [{_['qid']: _['qtmpl'] for _ in sec_details['sec_questions'] if _['qtmpl'] in [1, 3]}, sec_details['sec_name']]

        for sec_id in answer_data:
            for q_id in sec_qtml_wit_que_id[sec_id][0].keys():
                # check question answer template
                test_all_langs = answer_data[sec_id][q_id].keys()
                for lang_code in languages:
                    if not lang_code in test_all_langs:
                        continue
                    update = True
                    solution_str_data = answer_data[sec_id][q_id][lang_code][1]
                    for sentence in sentences_to_check[lang_code]:
                        if sentence in solution_str_data:
                            update = False
                            break
                    if update:
                        # Update answer with neaxt line after check break line if there is already break line at end of the string then not to add '<br>' tag
                        sol_str_without_end_tag = solution_str_data
                        end_tag_str = ''
                        '''
                        Slice end string of the solution to check for end tag
                        We check from the back that any end tag are there at the end of the solution string or not 
                        If yes then removed that end tag and we will again add that at the end after updating the solution string 
                        '''
                        for tag in end_tags:
                            tag_string_length = len(tag)
                            check_tag_str = solution_str_data[-tag_string_length:]
                            if tag == check_tag_str:
                                # store sliced tag to append again after modify the solution
                                end_tag_str = tag
                                sol_str_without_end_tag = solution_str_data[:-tag_string_length] 
                                break
                        
                        final_secntence_to_add = sentence_to_add[lang_code]
                        # Check if section is for hindi then content will be also in hindi so solution sententence should be also in hindi
                        if "hindi" in sec_qtml_wit_que_id[sec_id][1][lang_code].lower():
                            final_secntence_to_add = sentence_to_add["2"]
                        if "english" in sec_qtml_wit_que_id[sec_id][1][lang_code].lower():
                            final_secntence_to_add = sentence_to_add["1"]

                        correct_option_str = '%s%s' % ('<br>' if solution_str_data else '', final_secntence_to_add % chr(65 + answer_data[sec_id][q_id][lang_code][0].index(1)))
                        # Update final solution
                        answer_data[sec_id][q_id][lang_code][1] = sol_str_without_end_tag + correct_option_str + end_tag_str

        # Update data
        answer_data = escape.json_encode(answer_data)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_tests SET answer=$1 WHERE ID=$2;"
                await connection.execute(q, answer_data, test_data['id'])

                # Insert user tracking data
                q = "INSERT INTO eg_user_tracking_for_update_solution(user_id, test_id) VALUES($1, $2)"
                await connection.execute(q, int(self.current_user), test_data['id'])

        return self.write_api_response(1)


class FixPassageOrderSign(BaseHandler):
    @privdomainauthenticated
    @techManager
    def get(self):
        return self.render("admin/fix_passage_order_sign.html")

    @privdomainauthenticated
    @techManager
    async def post(self):
        l5_id = int(self.get_body_argument('l5_id'))
        
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
            qdata = await connection.fetchval(q, l5_id)
        
        if not qdata:
            return self.write_api_response('', False, 'Invalid Test ID')
        
        qdata = escape.json_decode(qdata)
        for sec in qdata['sec_details']:
            prev_pid, group_code = None, -1
            for idx_que, que_node in enumerate(sec['sec_questions']):
                curr_pid = que_node.get('pid')
                if curr_pid is None or curr_pid == '':
                    group_code += 1
                else:
                    if curr_pid != prev_pid:
                        group_code += 1
                order_sign = [idx_que, group_code]
                que_node['order_sign'] = order_sign
                prev_pid = curr_pid

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                qdata = escape.json_encode(qdata)
                q = "UPDATE eg_tests SET qdata=$1 WHERE ID=$2;"
                await connection.execute(q, qdata, l5_id)
        
        return self.write_api_response(1)


class GlobalTagging(BaseHandler):
    @privdomainauthenticated
    @userLevel8
    async def get(self):
        action = self.get_argument('action', None)
        
        SUPPORTED_LANG_IN_GLOBAL_TAG_ARTICLE = [1, 2]   # This variable contains the language code that are supported in global tag article.

        if action is None:
            return self.render("admin/global_tagging.html")

        elif action == 'add_global_question_tags':
            return self.render("admin/add_global_question_tags.html")

        elif action == 'render_global_tag_article':
            return self.render("admin/render_global_tag_article.html")

        elif action == 'assign_tags_with_l2':
            return self.render("admin/l2_tagging.html")

        elif action == 'get_global_tags_data':
            page = int(self.get_argument('page', 1))
            tag_name = self.get_argument('tag_name', None)
            has_article = self.get_argument('has_article', None)

            max_items_per_page = 50
            offset = (page - 1) * max_items_per_page
            optional_q, optional_q_args = list(), list()
            start_idx_optional_arguments = 3

            if tag_name:
                # Search for the global tag name
                q = "tag_name ILIKE $%s" % (len(optional_q) + start_idx_optional_arguments)
                tag_name = '%'+tag_name+'%'
                optional_q.append(q); optional_q_args.append(tag_name)

            if has_article == '1':
                # Search for the global tag with article (Idea is to show tag having at-least 1 article)
                q = "(article_data_1 IS NOT NULL OR article_data_2 IS NOT NULL)"
                optional_q.append(q)
            elif has_article == '0':
                # Search for the global tag without article (Idea is to show tag having 0 article)
                q = "(article_data_1 IS NULL AND article_data_2 IS NULL)"
                optional_q.append(q)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID, tag_name, date_created, article_data_1 IS NULL AS article_data_1_is_null, article_data_2 IS NULL AS article_data_2_is_null, passage_required_in_question, COUNT(1) OVER() AS total_row_count
                    FROM eg_global_question_tags
                    %s
                    ORDER BY tag_name
                    LIMIT $1 OFFSET $2;
                    ''' % mod_optional_q
                db_result_tag_data = await connection.fetch(q, max_items_per_page, offset, *optional_q_args)

            tag_data = dict()
            for _ in db_result_tag_data:
                tag_data[_['id']] = [_['tag_name'], str(_['date_created']), _['article_data_1_is_null'], _['article_data_2_is_null'], list(), _['passage_required_in_question']]

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EGQTM.que_topic_id, EGQTM.lang_id, COUNT(DISTINCT EGQTM.que_signature) AS total_question
                    FROM eg_global_question_tag_mapping AS EGQTM
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = EGQTM.l5_id
                    WHERE EGQTM.que_topic_id = ANY($1::INT[]) AND ETM.origin_wl_id = $2
                    GROUP BY EGQTM.que_topic_id, EGQTM.lang_id
                    ORDER BY EGQTM.que_topic_id, EGQTM.lang_id;
                    '''
                db_result_total_que_tag_and_lang_wise = await connection.fetch(q, tag_data.keys(), self.settings['whitelabel_priviledge_client_id'])
            
            for _ in db_result_total_que_tag_and_lang_wise:
                tag_data[_['que_topic_id']][4].append([_['lang_id'], _['total_question']])

            response_ds = {
                'tag_data': tag_data,
                'total_rows': db_result_tag_data[0]['total_row_count'] if db_result_tag_data else 0,
            }
            return self.write_api_response(response_ds)

        elif action == 'get_l2_data_with_tags':
            l2_id = int(self.get_argument('l2_id'))
             
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EGT.ID AS que_topic_id, EGT.tag_name, EGTM.lang_id, COUNT(DISTINCT EGTM.que_signature) AS total_question
                    FROM eg_global_question_tags as EGT
                    INNER JOIN eg_global_question_tag_mapping AS EGTM ON EGTM.que_topic_id = EGT.ID
                    INNER JOIN eg_tests AS L5 ON L5.ID = EGTM.L5_id
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE ETM.origin_wl_id = $1 AND L2.ID = $2
                    GROUP BY EGT.id, EGTM.que_topic_id, EGTM.lang_id
                    ORDER BY EGTM.que_topic_id, EGTM.lang_id;
                    '''
                db_result_tag_data = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], l2_id)

            tag_data = dict()
            for _ in db_result_tag_data:
                if _['que_topic_id'] not in tag_data:
                    tag_data[_['que_topic_id']] = [_['tag_name'], list()]
                tag_data[_['que_topic_id']][1].append([_['lang_id'], _['total_question']])
                
            return self.write_api_response(tag_data)

        elif action == 'get_article_data':
            tag_id = int(self.get_argument('tag_id'))
            lang_id = int(self.get_argument('lang_id'))
            if lang_id not in SUPPORTED_LANG_IN_GLOBAL_TAG_ARTICLE:
                return self.write_api_response("", False, "Language not supported")
            
            # Get article data for given tag id from eg_global_question_tags table
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT tag_name, article_data_%s AS article_data, article_pdf_file FROM eg_global_question_tags WHERE ID = $1;" % lang_id
                db_result_article_data = await connection.fetchrow(q, tag_id)

                q = '''
                    SELECT QQCT.ID, QQCT.status, QQCT.qc_review_fail_comment, QQCT.qc_review_fail_screenshots, EU.user_name AS qc_user_name, EUR.user_name AS qc_review_user_name
                    FROM eg_global_tag_article_quality_check_tracking AS QQCT
                    INNER JOIN eg_global_question_tags AS EGQT ON EGQT.ID=QQCT.tag_id
                    INNER JOIN eg_1_users AS EU ON EU.ID = QQCT.qc_user_id
                    LEFT JOIN eg_1_users AS EUR ON EUR.ID = QQCT.qc_review_user_id
                    WHERE QQCT.tag_id = $1 AND QQCT.lang_code = $2
                    ORDER BY QQCT.qc_date DESC;
                    '''
                db_result_article_qc_data = await connection.fetchrow(q, tag_id, str(lang_id))

            response_ds = dict()
            if db_result_article_data != None:
                response_ds['tag_name'] = db_result_article_data['tag_name']
                response_ds['article_data'] = db_result_article_data['article_data']
                response_ds['article_pdf_file'] = db_result_article_data['article_pdf_file']

            quality_checked_q_ids = dict()
            if db_result_article_qc_data != None:
                optonal_single_qc_data = {}
                if not db_result_article_qc_data['status']:
                    optonal_single_qc_data = {
                        'qc_review_fail_comment': db_result_article_qc_data['qc_review_fail_comment'],
                        'qc_review_fail_screenshots': db_result_article_qc_data['qc_review_fail_screenshots']
                    }

                single_qc_data = {
                    'id': db_result_article_qc_data['id'],
                    'status': db_result_article_qc_data['status'],
                    'qc_user_name': db_result_article_qc_data['qc_user_name'],
                    'qc_review_user_name': db_result_article_qc_data['qc_review_user_name'],
                    **optonal_single_qc_data
                }

                quality_checked_q_ids = {
                    lang_id: single_qc_data
                }

            response_ds['qc_ids'] = quality_checked_q_ids
            return self.write_api_response(response_ds)

        elif action == "get_question_location":
            tag_id = int(self.get_argument("tag_id"))
            lang_id = int(self.get_argument("lang_id"))
            page_no = int(self.get_argument('page_id', 1))
            l2_id = self.get_argument('l2_id', None)
            optional_q_args = list()
            optional_argument_start_idx = 5
            optional_q = ""
            if l2_id:
                optional_q = " AND L2.ID = $%s" % (len(optional_q_args) + optional_argument_start_idx)
                optional_q_args.append(int(l2_id))
            page_max_row = 50
            offset = (page_no - 1) * page_max_row
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS L0_name, L1.exam_name AS L1_name, L2.exam_name AS L2_name, L3.section_name AS L3_name, L4.section_name AS L4_name, ET.test_name AS L5_name, EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, COUNT(1) OVER() AS total_row_count
                    FROM eg_tests AS ET
                    INNER JOIN eg_sections AS L4 ON L4.ID = ET.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = ET.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ETM.origin_wl_id = $1 AND EGQTM.que_topic_id = $2 AND EGQTM.lang_id = $3 %s
                    ORDER BY L0.ID, L1.ID, L2.ID, L3.ID, L4.ID, ET.ID ASC
                    LIMIT %s OFFSET $4;
                    ''' % (optional_q, page_max_row)
                db_result_exams_data = await connection.fetch(q, self.settings['whitelabel_priviledge_client_id'], tag_id, lang_id, offset, *optional_q_args)
            response_ds = {
                'page_max_row': page_max_row
            }
            response_ds['paged_results'] = [[_['l0_name'], _['l1_name'], _['l2_name'], _['l3_name'], _['l4_name'], _['l5_name'], _['l5_id'], _['sec_id'], _['q_id']] for _ in db_result_exams_data]
            response_ds['count'] = db_result_exams_data[0]['total_row_count']
            return self.write_api_response(response_ds)

    @privdomainauthenticated
    @userLevel8
    async def post(self):
        action = self.get_argument('action')
        SUPPORTED_LANG_IN_GLOBAL_TAG_ARTICLE = [1, 2]   # This variable contains the language code that are supported in global tag article.

        if action == 'save_global_tags':
            '''
            Allowed users to save the global tags.
            1       :   Shashwat Vikram
            901     :   Kshitij Srivastava
            1436    :   Shubham Shukla
            124663  :   Atif Zaheer Khan
            685215  :   Sanjeev Pandey
            '''

            if self.current_user not in [1, 901, 124663, 685215, 1436]:
                return self.write_api_response("", False, "You are not allowed to add global tags.")

            tags_list = escape.json_decode(self.get_body_argument('tags'))
            passage_required_in_question = True if self.get_body_argument('passage_required_in_question', None) == '1' else None
            update_data = [tag.strip() for tag in tags_list]
            added_data = 0
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    for tag in update_data:
                        q = '''
                            INSERT INTO eg_global_question_tags(tag_name, user_id, passage_required_in_question)
                            VALUES($1, $2, $3)
                            ON CONFLICT (tag_name) DO NOTHING;
                            '''
                        res = await connection.execute(q, tag, self.current_user, passage_required_in_question)
                        added_data += (int(res[-1]))
            if added_data < len(update_data):
                if len(update_data) == 1:
                    return self.write_api_response("", False, "Tag already available in the database")
                else:
                    return self.write_api_response("", False, "Some of the tags were already available in database, others were added")
            return self.write_api_response(1)

        elif action == 'search_question_tag':
            # This action is used to search the tags from table "eg_global_question_tags"
            keyword = self.get_body_argument('keyword')
            # Empty keyword check
            if not keyword:
                return self.write_api_response("", False, "No keyword provided")

            primary_search_keyword = await self.sanitize_input(keyword)
            primary_search_keyword = primary_search_keyword.strip()
            if len(primary_search_keyword) < 3:
                return self.write_api_response("", False, "Keyword should be atleast 3 characters in length")

            primary_search_keyword = '%'+primary_search_keyword.lower()+'%'
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT ID, tag_name FROM eg_global_question_tags WHERE tag_name ILIKE $1;'
                match_tags = await connection.fetch(q, primary_search_keyword)

            # Create and return API response
            response_ds = []
            for tag in match_tags:
                response_ds.append({
                    "id": tag['id'],
                    "text": tag['tag_name']
                })
            return self.write_api_response(response_ds)

        elif action == 'save_l2_tags':
            l2_id = int(self.get_body_argument('l2_id'))
            tag_ids_array = escape.json_decode(self.get_body_argument('tag_ids'))

            added_tags_count = 0
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    for tag_id in tag_ids_array:
                        q = '''
                            INSERT INTO eg_l2_id_global_question_tags_mapping(l2_id, que_tag_id)
                            VALUES($1, $2)
                            ON CONFLICT (l2_id, que_tag_id) DO NOTHING;
                            '''
                        res = await connection.execute(q, l2_id, int(tag_id))
                        added_tags_count += (int(res[-1]))
            if added_tags_count < len(tag_ids_array):
                if len(tag_ids_array) == 1:
                    return self.write_api_response("", False, "Tag already assigned to this L2.")
                else:
                    return self.write_api_response("", False, "Some of the tags were already assigned to this L2, others were assigned")
            return self.write_api_response(1)

        elif action == 'delete_l2_global_tag_mapping':
            l2_id = int(self.get_body_argument('l2_id'))
            que_tag_id = int(self.get_body_argument('tag_id'))

            async with self.settings['pool'].acquire() as connection:
                # Check if sent l2_id has any question which has que_tag_id assigned
                q = '''
                    SELECT COUNT(1)
                    FROM eg_global_question_tag_mapping AS EGQTM
                    INNER JOIN eg_tests AS L5 ON L5.ID = EGQTM.l5_id
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_exams AS L2 On L2.ID = L4.exam_id
                    WHERE L2.ID = $1 AND EGQTM.que_topic_id = $2;
                    '''
                db_result_assigned_que_count = await connection.fetchval(q, l2_id, que_tag_id)
                if db_result_assigned_que_count:
                    # If count is returned, it means there are questions in given L2 with assigned que_tag_id, So we return error.
                    return self.write_api_response("", False, "Tag was not deleted because it is used in a question.")
                # If no count is fethced then delete the tag mapping
                async with connection.transaction():
                    q = '''
                        DELETE FROM eg_l2_id_global_question_tags_mapping
                        WHERE l2_id = $1 AND que_tag_id = $2;
                        '''
                    await connection.execute(q, l2_id, que_tag_id)
            return self.write_api_response(1)

        elif action == 'save_article_data':
            tag_id = int(self.get_body_argument('tag_id'))
            article_data = self.get_body_argument('article_data')
            article_lang = int(self.get_body_argument('article_lang'))
            if article_lang not in SUPPORTED_LANG_IN_GLOBAL_TAG_ARTICLE:
                return self.write_api_response("", False, "Language not supported")

            # Get all files
            files = self.request.files.values()
            if files:
                def getFileHash(x):
                    if isinstance(x, str):
                        fname, ext = os.path.splitext(x)
                        fname = sha256((fname+fname[::-1]).encode()).hexdigest()[:32]
                        ext = ext.lower()
                        return fname+ext
                    raise IndexError

                dump_path = getWhitelabelClientMediaLocation('global_question_tag_article_images', self.eg_hosttable_prefix)
                if not os.path.exists(dump_path):
                    os.makedirs(dump_path)
                for filehandle_data in files:
                    filehandle = filehandle_data[0]
                    filename = filehandle['filename']
                    fid, ext = uuid4().hex, os.path.splitext(filename)[1]
                    new_filename = getFileHash(fid + ext)
                    new_path = "%s/%s" % (dump_path, new_filename)
                    with open(new_path, 'wb') as f:
                        f.write(filehandle['body'])
                    self.settings['log'].info(" >> Saved new file at location: %s" % new_path)
                    ############################
                    article_data = replaceImage(article_data, filename, new_path)

            # Update the article data in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_global_question_tags SET article_data_%s = $1 WHERE ID = $2;" % article_lang
                    await connection.execute(q, article_data, tag_id)
                    # Add Record of Article Add/Edit history
                    q = "INSERT INTO eg_tracking_global_question_tags_article (tag_id, user_id) VALUES ($1, $2);"
                    await connection.execute(q, tag_id, self.current_user)
            return self.write_api_response(1)

        elif action == 'save_article_pdf':
            tag_id = int(self.get_body_argument('tag_id'))
            article_lang = self.get_body_argument('article_lang')
            
            if int(article_lang) not in SUPPORTED_LANG_IN_GLOBAL_TAG_ARTICLE:
                return self.write_api_response("", False, "Language not supported")

            # Get Article PDF
            article_pdf = self.request.files.get('article_pdf')
            if not article_pdf:
                return self.write_api_response("", False, "Upload the article PDF")
            
            if article_pdf:
                q = "SELECT article_pdf_file FROM eg_global_question_tags WHERE ID = $1;"
                async with self.settings['pool'].acquire() as connection:
                    article_pdf_file = await connection.fetchval(q, tag_id)

                article_pdf_file = escape.json_decode(article_pdf_file) if article_pdf_file else dict()

                dump_path = getWhitelabelClientMediaLocation('global_question_tag_article_pdf', self.eg_hosttable_prefix)
                if not os.path.exists(dump_path):
                    os.makedirs(dump_path)
                article_pdf_file_path = '%s/%s_%s_%s.pdf' % (dump_path, uuid4().hex, tag_id, article_lang)
                with open(article_pdf_file_path, 'wb') as f:
                    f.write(article_pdf[0]['body'])
                    
                article_pdf_file[article_lang] = article_pdf_file_path
                article_pdf_path = escape.json_encode(article_pdf_file)
            # Update the article data in database
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_global_question_tags SET article_pdf_file = $1 WHERE ID = $2;"
                    await connection.execute(q, article_pdf_path, tag_id)
                    # Add Record of Article Add/Edit history
                    q = "INSERT INTO eg_tracking_global_question_tags_article (tag_id, user_id) VALUES ($1, $2);"
                    await connection.execute(q, tag_id, self.current_user)
            return self.write_api_response(1)

        elif action == 'delete_duplicate_tag':
            duplicate_tag_id = int(self.get_body_argument('duplicate_tag_id'))
            target_tag_id = int(self.get_body_argument('target_tag_id'))
            # If we have recieved the request at backend we can be sure that the tag IDS are not same
            # And we can continue to replace duplicate_tag_id with target_tag_id at all places.

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Replace duplicate_tag_id with target_tag_id in eg_global_question_tag_mapping
                    q = '''
                        UPDATE eg_global_question_tag_mapping
                        SET que_topic_id = $1, last_updated = NOW() AT TIME ZONE 'UTC'
                        WHERE que_topic_id = $2;
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)
                    # Replace duplicate_tag_id with target_tag_id in eg_tracking_question_deletion
                    q = '''
                        UPDATE eg_tracking_question_deletion
                        SET que_topic_id = $1
                        WHERE que_topic_id = $2;
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)
                    # Replace duplicate_tag_id with target_tag_id in eg_l2_id_global_question_tags_mapping
                    q = '''
                        UPDATE eg_l2_id_global_question_tags_mapping
                        SET que_tag_id = $1
                        WHERE que_tag_id = $2 AND l2_id NOT IN (
                            SELECT l2_id FROM eg_l2_id_global_question_tags_mapping WHERE que_tag_id = $1
                        );
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)

                    # Replace duplicate_tag_id with target_tag_id in eg_video_courses_dropbox_videos
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET question_topic_tag_id = $1
                        WHERE question_topic_tag_id = $2;
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)

                    # Replace duplicate_tag_id with target_tag_id in eg_video_id_global_question_tags_mapping
                    q = '''
                        UPDATE eg_video_id_global_question_tags_mapping
                        SET que_tag_id = $1
                        WHERE que_tag_id = $2;
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)

                    # Replace duplicate_tag_id with target_tag_id in eg_ebook_courses_dropbox_ebooks
                    q = '''
                        UPDATE eg_ebook_courses_dropbox_ebooks
                        SET question_topic_tag_id = $1
                        WHERE question_topic_tag_id = $2;
                        '''
                    await connection.execute(q, target_tag_id, duplicate_tag_id)

                    # Delete duplicate_tag_id from eg_l2_id_global_question_tags_mapping, here we deleting only those mapping were not updated due to conflict.
                    q = "DELETE FROM eg_l2_id_global_question_tags_mapping WHERE que_tag_id = $1;"
                    await connection.execute(q, duplicate_tag_id)

                    # Delete tag_id from eg_tracking_global_question_tags_article.
                    q = "DELETE FROM eg_tracking_global_question_tags_article WHERE tag_id = $1;"
                    await connection.execute(q, duplicate_tag_id)

                    # Delete tag_id from eg_global_tag_article_quality_check_tracking.
                    q = "DELETE FROM eg_global_tag_article_quality_check_tracking WHERE tag_id = $1;"
                    await connection.execute(q, duplicate_tag_id)

                    # Delete duplicate_tag_id from eg_global_question_tags
                    q = "DELETE FROM eg_global_question_tags WHERE ID = $1;"
                    await connection.execute(q, duplicate_tag_id)
            return self.write_api_response(1)

        elif action == 'edit_tag_details':
            tag_id = int(self.get_body_argument('tag_id'))
            tag_name = self.get_body_argument('tag_name')
            passage_required_in_question = True if self.get_body_argument('passage_required_in_question', None) == '1' else None

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_global_question_tags SET tag_name = $1, passage_required_in_question = $3 WHERE ID = $2;"
                    await connection.execute(q, tag_name, tag_id, passage_required_in_question)
            return self.write_api_response(1)

        elif action == 'delete_tag':
            tag_id = int(self.get_body_argument('tag_id'))

            async with self.settings['pool'].acquire() as connection:
                # Checking L2 and tag_id mapping 
                q = '''
                    SELECT L2.exam_name FROM eg_l2_id_global_question_tags_mapping AS ELGQTM
                    INNER JOIN eg_exams AS L2 ON L2.ID = ELGQTM.l2_id
                    WHERE ELGQTM.que_tag_id = $1;
                    '''
                db_result_l2_names = await connection.fetch(q, tag_id)
                l2_names = [_['exam_name'] for _ in db_result_l2_names]
                l2_names_string = ", ".join(l2_names)
                if l2_names_string:
                    return self.write_api_response('', False, "You can't delete this tag because this tag is mapped with %s" % l2_names_string)

                async with connection.transaction():
                    q = "DELETE FROM eg_global_question_tags WHERE ID = $1;"
                    await connection.execute(q, tag_id)
            return self.write_api_response(1)

        elif action == 'convert_docx_to_html':
            def convertDocxToHtml(docx_file_path, html_file_path, article_media_path):
                # This def is used to convert the Docx file into HTML and return the HTML string.
                filters = ['pandoc-citeproc']
                pdoc_args = ['--mathml','--extract-media',article_media_path]
                output = convert_file(docx_file_path, to='html5', outputfile=html_file_path, extra_args=pdoc_args, filters=filters)
                with open(html_file_path, 'r', encoding='utf-8') as f1:
                    html = f1.read()
                os.remove(docx_file_path)
                os.remove(html_file_path)
                return html

            long_artical_docx_file = self.request.files['long_artical_docx'][0]

            fname = long_artical_docx_file['filename']
            if os.path.splitext(fname)[1] != ".docx":   # checking extension.
                return self.write_api_response("", False, "Invalid File. Please select a Docx File.")
            
            fname = uuid4().hex[:10]

            article_media_path = getWhitelabelClientMediaLocation('global_question_tag_article_images', self.eg_hosttable_prefix)
            article_media_path = '%s/%s' % (article_media_path, fname)

            docx_file_path = "%s/%s.docx" % (os.getenv("TEMP_DUMP_FOLDER"), fname)
            html_file_path = "%s/%s.html" % (os.getenv("TEMP_DUMP_FOLDER"), fname)

            with open(docx_file_path, 'wb') as fh:
                fh.write(long_artical_docx_file['body'])
            
            try:
                html = await IOLoop.current().run_in_executor(None, convertDocxToHtml, docx_file_path, html_file_path, article_media_path)
                return self.write_api_response(html)
            except:
                return self.write_api_response("", False, "Failed Docx to HTML conversion.")

        elif action == 'set_article_qc_status':
            status_type = self.get_argument('status_type')
            if status_type == 'pass':
                tag_id = int(self.get_argument('tag_id'))
                lang_id = await self.sanitize_input(self.get_argument('lang_id'))
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_global_tag_article_quality_check_tracking (tag_id, lang_code, qc_user_id) 
                            VALUES ($1, $2, $3) RETURNING ID;
                            ''' 
                        qc_id = await connection.fetchval(q, tag_id, lang_id, self.current_user)
                response_ds = {
                    'id': qc_id,
                    'status': True,
                    'qc_user_name': self.current_user_name
                }
                return self.write_api_response(response_ds)

        elif action == 'set_article_qcr_status':
            status_type = self.get_argument('status_type')
            if status_type == 'pass':
                qc_id = int(self.get_body_argument('qc_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT COUNT(1) FROM eg_global_tag_article_quality_check_tracking WHERE ID = $1 AND status;"
                    qc_pass = await connection.fetchval(q, qc_id)
                    if not qc_pass:
                        return self.write_api_response("", False, "This question is marked as QC Failed, you should first pass the QC.")

                    async with connection.transaction():
                        q = '''
                            UPDATE eg_global_tag_article_quality_check_tracking
                            SET qc_review_user_id = $1, qc_review_date=NOW() at time zone 'utc'
                            WHERE ID = $2;
                            '''
                        await connection.execute(q, self.current_user, qc_id)
                response_ds = {
                    'qc_review_user_name': self.current_user_name
                }
                return self.write_api_response(response_ds)

            elif status_type == 'fail':
                qc_id = int(self.get_body_argument('qc_id'))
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
                            UPDATE eg_global_tag_article_quality_check_tracking
                            SET status = $1, qc_review_user_id = $2, qc_review_fail_comment = $3, qc_review_fail_screenshots = $4, qc_review_date=NOW() at time zone 'utc'
                            WHERE ID = $5;
                            '''
                        await connection.execute(q, None, self.current_user, qc_review_fail_comment, qc_review_fail_screenshots, qc_id)

                response_ds = {
                    'qc_review_user_name': self.current_user_name,
                    'qc_review_fail_screenshots': qc_review_fail_screenshots
                }
                return self.write_api_response(response_ds)

        return self.write_api_response('', False, 'Invalid action')


class ActivateAllTests(BaseHandler):
    @privdomainauthenticated
    @salesTeam
    def get(self):
        return self.render("admin/activate_all_tests.html")

    @privdomainauthenticated
    @salesTeam
    async def post(self):
        product_type = self.get_body_argument('product_type')                    # product_type may be "tests" or "video_courses"
        wl_client_id = int(self.get_body_argument('wl_client_id'))
        user_email = await self.sanitize_input(self.get_body_argument('user_email'))
        package_validity = int(self.get_body_argument('package_validity', None)) if self.get_body_argument('package_validity', None) else None

        gateway_type = '-'
        amount = 0
        xda_device_id = 2
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Get user ID from user_email and whitelabel client id provided from front-end.
                q = "SELECT ID FROM eg_%s_users WHERE user_email = $1;" % wl_client_id
                user_id = await connection.fetchval(q, user_email)
                if not user_id:
                    return self.write_api_response("", False, "User Not Found")
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                brand_name = await connection.fetchval(q, wl_client_id, 'name_brand')
                brand_prefix = 'EG'
                if brand_name and wl_client_id != int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                    brand_prefix = brand_name[0:2].upper()

                if product_type == 'tests':
                    '''
                    Structure of package_validity_and_package_id_mapping:
                        {
                            <validity>: <package_id>,
                            <validity>: <package_id>
                        }
                    '''
                    package_validity_and_package_id_mapping = {
                        1: 11900,
                        30: 2256,
                        90: 2305
                    }
                    # This package id is used to activate all test package for a user.
                    package_id = package_validity_and_package_id_mapping.get(package_validity)
                    if package_id is None:
                        return self.write_api_response("", False, "Choose a valid exam package validity!")
                    txnid = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))

                    # Check if user has already been alloted all test package.
                    q = "SELECT COUNT(1) FROM eg_%s_user_id_package_map WHERE user_id = $1 AND package_id = $2;" % wl_client_id
                    alloted_package = await connection.fetchval(q, user_id, package_id)
                    if alloted_package:
                        return self.write_api_response("", False, "User has already been allotted all test package!")
                    
                    # Allot the package.
                    q = '''
                        INSERT INTO eg_%s_payment_transactions
                            (user_id, package_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7)
                        RETURNING ID;
                        ''' % wl_client_id
                    transaction_id = await connection.fetchval(q, user_id, package_id, txnid, txnid, gateway_type, amount, xda_device_id)        
                    q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % wl_client_id
                    await connection.execute(q, user_id, package_id, transaction_id)

                    q = '''
                        INSERT INTO eg_tracking_activate_all_tests (user_id, origin_wl_id, user_id_activated)
                        VALUES ($1, $2, $3);
                        '''
                    await connection.execute(q, self.current_user, wl_client_id, user_id)
                else:
                    extra_order_data = escape.json_encode({"packages_price": {"vdco": amount}})
                    # Get all the video-course on website that are not allotted yet to the user
                    q = '''
                        SELECT DISTINCT(VC.ID) AS video_pack_id
                        FROM eg_video_courses AS VC
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.video_course_id = VC.ID AND PT.user_id = $2
                        WHERE VC.origin_wl_id = $1 AND PT.video_course_id IS NULL;
                        ''' % wl_client_id
                    db_result_video_courses_not_allotted = await connection.fetch(q, wl_client_id, user_id)
                    for db_row in db_result_video_courses_not_allotted:
                        txnid = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))
                        q = '''
                            INSERT INTO eg_%s_payment_transactions
                                (user_id, video_course_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, extra_order_data)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                            RETURNING ID;
                            ''' % wl_client_id
                        transaction_id = await connection.fetchval(q, user_id, db_row['video_pack_id'], txnid, txnid, gateway_type, amount, xda_device_id, extra_order_data)

        return self.write_api_response(1)


class ReportedQuestionsAnalytics(BaseHandler):
    @privdomainauthenticated
    @userLevel6
    async def get(self):
        return self.render("admin/reported_questions_analytics.html")

    @privdomainauthenticated
    @userLevel6
    async def post(self):
        action = self.get_argument('action')
        from_date = self.get_body_argument('from_date')
        to_date = self.get_body_argument('to_date')
        from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
        to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")

        if action == 'get_reported_questions_analytics':
            async with self.settings['pool'].acquire() as connection:
                # Get visited questions dates
                q = '''
                    SELECT MIN(date_submitted) as from_date, MAX(date_submitted) as to_date
                    FROM eg_%s_user_report
                    WHERE date_submitted BETWEEN $1 AND $2;
                    ''' % self.eg_hosttable_prefix
                visited_dates = await connection.fetchrow(q, from_date, to_date)

                if visited_dates['from_date'] != None and visited_dates['to_date'] != None:
                    date_unit = getDateUnitUsingDaysgap(None, [visited_dates['from_date'], visited_dates['to_date']])

                    # Get visited questions data
                    q = '''
                        SELECT date_trunc('%s', date_submitted at time zone '-05:30') AS truncated_date, SUM(visited_questions_count) as visited_questions
                        FROM eg_%s_user_report
                        WHERE date_submitted BETWEEN $1 AND $2
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, self.eg_hosttable_prefix)
                    visited_questions = await connection.fetch(q, from_date, to_date)

                    # Get reported questions data
                    q = '''
                        SELECT date_trunc('%s', date_submitted at time zone '-05:30') AS truncated_date, COUNT(1) as reported_questions
                        FROM eg_%s_report_question
                        WHERE date_submitted BETWEEN $1 AND $2
                        GROUP BY truncated_date ORDER BY truncated_date;
                        ''' % (date_unit, self.eg_hosttable_prefix)
                    reported_questions = await connection.fetch(q, from_date, to_date)

            response_ds = {
                'data': [],
                'date_unit': None
            }
            if len(reported_questions) != 0:
                reported_data = {_['truncated_date']: _['reported_questions'] for _ in reported_questions}
                ratio_data = dict()
                for db_data_ds in visited_questions:
                    date = db_data_ds['truncated_date']
                    if date not in reported_data.keys():
                        ratio_data[date] = 0
                    else:
                        if db_data_ds['visited_questions'] is None:
                            ratio_data[date] = 0
                        else:
                            ratio_data[date] = round((reported_data[date] / db_data_ds['visited_questions'])*100, 2)

                response_ds['date_unit'] = date_unit
                response_ds['data'] = [(str(row[0]), row[1]) for row in sorted(ratio_data.items(), key=lambda x: x[0])]
            self.write_api_response(response_ds)


class TechTeam(BaseHandler):
    @privdomainauthenticated
    @techTeam
    async def get(self):
        action = self.get_argument('action', None)

        if action is None:
            return self.render("admin/tech_team/homepage.html")

        elif action == 'assign_gitlab_pr':
            return self.render("admin/tech_team/assign_pr_gitlab.html")
        elif action == 'get_error_logs':
            return self.render("admin/get_error_logs.html")
        elif action == 'pull_pr_on_stg_server':
            return self.render("admin/tech_team/pull_pr_on_stg_server.html")
        elif action == 'get_git_logs':
            return self.render("admin/tech_team/get_git_logs.html")
        else:
            return self.write_api_response("", False, "Invalid action")

    @privdomainauthenticated
    @techTeam
    async def post(self):
        action = self.get_argument('action')

        if action == 'assign_shaman_pr_gitlab':
            # Process body arguments
            project_id = int(self.get_body_argument('project_id'))
            pr_id = int(self.get_body_argument('pr_id'))
            assignee_id = int(self.get_body_argument('assignee_id'))
            # Retrieve Gitlab access token from server
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'gitlab_assign_pr_access_token';
                    '''
                gitlab_assign_pr_access_token = await connection.fetchval(q)
            if gitlab_assign_pr_access_token is None:
                return self.write_api_response("", False, "Gitlab access token not set on server")
            # Assign PR on Gitlab
            req_headers = {
                'Authorization': 'Bearer %s' % gitlab_assign_pr_access_token
            }
            url = "https://gitlab.com/api/v4/projects/%s/merge_requests/%s?assignee_id=%s" % (project_id, pr_id, assignee_id)
            async with aiohttp.ClientSession() as session:
                resp = await session.put(url, headers=req_headers)
                if resp.status != 200:
                    return self.write_api_response("", False, "Invalid details")
                # Validate if assignment happened successfully as gitlab doesn't give error for cases when user is not in project.
                resp_json = await resp.json()
                all_assignees_ids = list(map(lambda x: x['id'], resp_json['assignees']))
                if assignee_id not in all_assignees_ids:
                    return self.write_api_response("", False, "Selected user doesn't belong to the project")
            # Revert back with positive response
            return self.write_api_response(1)
        
        elif action == 'get_error_logs':
            lines_of_log = self.get_argument("lines_of_log", None)

            def get_logs():
                cmd = ['tail', '-%s' % lines_of_log, 'tornado_error.log']
                out, err = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).communicate()
                return out, err
            out, err = await IOLoop.current().run_in_executor(None, get_logs)
            if err:
                return self.write_api_response("", False, "Sorry. An internal error occured during log fetching process.")
            if out and lines_of_log:
                return self.write_api_response(out.decode('utf-8').strip())
            else:
                return self.write_api_response("", False, "Sorry. An internal error occured during log fetching process.")

        if action == 'pull_pr_on_stg_server':
            '''
            This action pull the PR and autoreload the STG server.
            Note: This feature working only on STG server not working on Live Server.
            '''
            def executeGitCommand(cmd, cmd_type=None):
                try:
                    out = subprocess.run(cmd, check=True, shell=True, stderr=subprocess.PIPE, stdout=subprocess.PIPE)
                    output, err = out.stdout.decode('utf-8'), out.stderr.decode('utf-8')
                except subprocess.CalledProcessError as e:
                    output, err = e.stdout.decode('utf-8'), e.stderr.decode('utf-8')
                finally:
                    output_log = "########################################################\nOutput :\n %s \nError :\n %s\n########################################################\n" % (output, err)
                    with open("git_logs.log", 'a') as f:
                        f.write(output_log)

                    if cmd_type == 'checkout':
                        if "error" in err or "error" in output:
                            return False
                    elif cmd_type == 'pr_no_fetch':
                        if "fatal" in err or "fatal" in output:
                            return False
                    elif cmd_type == 'merge_pr':
                        if "CONFLICT" in err or "CONFLICT" in output:
                            return False
                    elif cmd_type == 'new_branch_checkout':
                        if "stash" in err or "stash" in output:
                            return False
                    return True

            if self.eg_hosttable_meta['fqdn'] != 'https://stgtestseries.edugorilla.com':
                return self.write_api_response("", False, "This feature only works on STG server")

            # Process body arguments
            pr_number = int(self.get_body_argument('pr_id'))

            master_branch_name = "whitelabel"
            local_branch = "local_%s" % master_branch_name
            remote_name = "markkshitij"

            checkout_status = executeGitCommand('git checkout %s' % local_branch, cmd_type='checkout')
            if not checkout_status:
                new_branch_checkout = executeGitCommand('git checkout -b %s -t %s/%s' % (local_branch, remote_name, master_branch_name), cmd_type='new_branch_checkout')
                if not new_branch_checkout:
                    return self.write_api_response("", False, "Sorry, Due to the same file changes need to stash first.")

            try:
                executeGitCommand('git branch -D pr_%s' % pr_number)
                pr_branch_pull_cmd = "merge-requests/%s/head:pr_%s" % (pr_number, pr_number)
                status = executeGitCommand('git fetch %s %s' % (remote_name, pr_branch_pull_cmd), cmd_type='pr_no_fetch')
                if not status:
                    return self.write_api_response("", False, "Make sure you have entered correct PR Number")
                merge_status = executeGitCommand('git merge --no-ff pr_%s' % pr_number, cmd_type = 'merge_pr')
                if merge_status:
                    return self.write_api_response(1, True, "PR pulled successfully!")
                else:
                    executeGitCommand('git merge --abort')
                    executeGitCommand('git fetch %s' % remote_name)
                    executeGitCommand('git checkout %s' % master_branch_name)
                    executeGitCommand('git branch -D  %s' % local_branch)
                    executeGitCommand('git checkout -b %s -t %s/%s' % (local_branch, remote_name, master_branch_name))

                    executeGitCommand('git branch -D pr_%s' % pr_number)
                    pr_branch_pull_cmd = "merge-requests/%s/head:pr_%s" % (pr_number, pr_number)
                    executeGitCommand('git fetch %s %s' % (remote_name, pr_branch_pull_cmd))
                    executeGitCommand('git merge --no-ff pr_%s' % pr_number)
                    return self.write_api_response(1, True, "PR pulled successfully and due to merge conflict, All existing PRs from staging have been removed.")
            except subprocess.CalledProcessError as e:
                executeGitCommand('git merge --abort')
                requestHandlerErrorLogging(self, e)
                return self.write_api_response("", False, "Sorry. An internal error occured during pulling PR.")

        elif action == 'get_git_logs':
            if self.eg_hosttable_meta['fqdn'] != 'https://stgtestseries.edugorilla.com':
                return self.write_api_response("", False, "This feature only works on STG server")

            lines_of_log = self.get_argument("lines_of_log", None)

            def get_logs():
                cmd = ['tail', '-%s' % lines_of_log, 'git_logs.log']
                out, err = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).communicate()
                return out, err

            out, err = await IOLoop.current().run_in_executor(None, get_logs)
            if err:
                return self.write_api_response("", False, "Sorry. An internal error occured during log fetching process.")
            if out and lines_of_log:
                return self.write_api_response(out.decode('utf-8').strip())
            else:
                return self.write_api_response("", False, "Sorry. An internal error occured during log fetching process.")

        else:
            return self.write_api_response("", False, "Invalid action")

class importExternalSiteData(BaseHandler):
    @privdomainauthenticated
    @contentTeam
    async def get(self):
        return self.render("admin/import_external_site_data.html", user_id=self.current_user)