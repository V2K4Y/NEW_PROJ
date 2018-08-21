from tornado import escape
from tornado.web import authenticated
from tornado.ioloop import IOLoop
from uuid import uuid4
from .base import BaseHandler


async def L2Details(pool, L1_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'SELECT ID, exam_name FROM eg_exams WHERE level=2 AND parent_id=%s' % L1_id
            L2_res = await connection.fetch(q)
            L2_ids = [str(x['id']) for x in L2_res]
            q = '''
                SELECT
                    ID,
                    exam_name,
                    L3.total AS total
                    FROM
                    eg_exams
                    INNER JOIN (
                        SELECT
                        L4.exam_id,
                        SUM(L5.total) AS total
                        FROM
                        eg_sections AS L4
                        INNER JOIN(
                            SELECT
                            section_id,
                            COUNT(*) AS total
                            FROM
                            eg_tests
                            GROUP BY
                            section_id
                        ) AS L5 ON L4.ID = L5.section_id
                        WHERE
                        L4.exam_id IN (%s)
                        GROUP BY
                        L4.exam_id
                    ) AS L3 ON eg_exams.ID = L3.exam_id
                WHERE level=2;
                    ''' % ','.join(L2_ids)
            res = await connection.fetch(q)

    # Preparing data in standard L2 format
    L2 = []
    if res:
        for x in res:
            L2.append({
                'name': x['exam_name'],
                'url': '/ecatalog/%s/%s' % (x['id'], x['exam_name']),
                'total': int(x['total'])
            })
    else:
        # This happens when no tests are in `eg_tests` for the given L1_id.
        # Hence to handle the empty cases, because of the way query is designed, we fill with 0.
        for x in L2_res:
            L2.append({
                'name': x['exam_name'],
                'url': None,
                'total': 0
            })
    # Seo friendly conversion of url.
    # Not exporting this as a function call in-order to keep the functional overhead minimal.
    # Function call is expensive in python.
    for x in L2:
        if x['url']:
            t1 = x['name']
            # Keeping only alphabets, numbers and space
            t2 = ''.join([i for i in t1 if i.isalnum() or i == ' '])
            # Remove consecutive space
            t3 = ' '.join(t2.split())
            # Converting space to '-' and converting to lowercase
            t4 = t3.replace(' ', '-').lower()
            x['url'] = x['url'].replace(t1, t4)
    return L2


async def L4Details(pool, L3_id):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_name FROM eg_sections WHERE parent_id=%s AND level=4;" % L3_id
            res = await connection.fetch(q)
    L4 = []
    L4_ids = [str(x['id']) for x in res]
    L5 = await L5Details(pool, L4_ids)
    for x in res:
        L4.append({
            'L5': L5.get(x['id'], []),
            'name': x['section_name']
        })
    return L4


async def L5Details(pool, L4_ids):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, section_id, test_name, sect_data, duration FROM eg_tests WHERE section_id IN (%s)" % ','.join(
                L4_ids)
            res = await connection.fetch(q)
    # Preparing data in standard L5 format
    L5 = dict()
    for x in res:
        sect_data = escape.json_decode(x['sect_data'])
        questions, marks = 0, 0
        for val in sect_data.values():
            questions += val['q_count']
            marks += val['q_mark']
        if x['section_id'] in L5:
            L5[x['section_id']].append(
                (x['test_name'], questions, marks, x['duration'], '/testapp/%s' % x['id']))
        else:
            L5[x['section_id']] = [
                (x['test_name'], questions, marks, x['duration'], '/testapp/%s' % x['id'])]
    return L5


###########################################################################################
###########################################################################################


class EC_L1(BaseHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = 'SELECT ID, exam_name FROM eg_exams WHERE level=1'
                res = await connection.fetch(q)
                stat = [0, 0]           # [exams_covered, tests_available]
                stat[0] = await connection.fetchval("SELECT COUNT(1) AS total FROM eg_exams WHERE level=2;")
                stat[1] = await connection.fetchval("SELECT COUNT(1) as total FROM eg_tests;")
        # Preparing data from standard L1 format
        data = {
            'users_month': 0,
            'exams_covered': stat[0],
            'tests_available': stat[1],
            'questions_attempted': 0,
            'L1': []
        }
        for x in res:
            data['L1'].append({
                'name': x['exam_name'],
                'url': '/api/v1/ecatalog/L2/' + str(x['id']),
                'L2': []
            })
        data['L1'][0]['L2'] = await L2Details(self.settings['pool'], data['L1'][0]['url'].split('/')[-1])
        self.write(data)


class EC_L2(BaseHandler):
    async def get(self, L1_id):
        data = await L2Details(self.settings['pool'], L1_id)
        # Lists are not converted into json for security purpose. Hence writing for exclusive cases.
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))


class EC_L3(BaseHandler):
    async def get(self, L2_id):
        data = {
            'tests_taken': 0,
            'tests_available': 0,
            'students': 0,
            'L3': []
        }
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, section_name FROM eg_sections WHERE exam_id=%s AND level=3;" % L2_id
                res = await connection.fetch(q)
                q = '''
                SELECT
                    SUM(L5.total) AS total
                FROM
                    eg_sections AS L4
                INNER JOIN(
                        SELECT
                        section_id,
                        COUNT(*) AS total
                        FROM
                        eg_tests
                        GROUP BY
                        section_id
                    ) AS L5
                ON L4.ID = L5.section_id
                WHERE
                    L4.exam_id =  %s
                GROUP BY
                    L4.exam_id
                ''' % L2_id
                stat = [0]              # [tests_available]
                stat[0] = int(await connection.fetchval(q))
        # Preparing Data for standard L3 format
        data['tests_available'] = stat[0]
        for x in res:
            data['L3'].append({
                'L4': [],
                'url': '/api/v1/ecatalog/L4/' + str(x['id']),
                'name': x['section_name'],
            })
        data['L3'][0]['L4'] = await L4Details(self.settings['pool'], data['L3'][0]['url'].split('/')[-1])
        self.write(data)


class EC_L4(BaseHandler):
    async def get(self, L3_id):
        data = await L4Details(self.settings['pool'], L3_id)
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.write(escape.json_encode(data))


###########################################################################################
###########################################################################################
# TEST APPLICATION API

class TestApp(BaseHandler):
    @authenticated
    async def get(self, test_id):
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Check if a previous test exists in test session of same user
                token = await connection.fetchval('SELECT test_token FROM eg_test_session WHERE user_id=%s AND test_id=%s' %
                                                  (self.current_user, test_id))
                ############################################
                # If an already started test exists, decide what has to be done.
                # Currently just removing that token.
                if token:
                    q = "DELETE FROM eg_test_session WHERE user_id=%s AND test_id=%s" % (
                        self.current_user, test_id)
                    await connection.execute(q)
                    self.settings['log'].info(" ## DB_CALL: Deleted an existing test session with same user_id and test_id in table eg_test_session")
                ############################################

                # Set the test session token in eg-test_session
                token = await IOLoop.current().run_in_executor(None, uuid4)
                token = token.hex
                q = "INSERT INTO eg_test_session (user_id, test_id, test_token) VALUES (%s, %s, '%s')" % (
                    self.current_user, test_id, token)
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Inserted new test tession for user_id = %s and test_id = %s"%(self.current_user, test_id))

                # Get data
                q = "SELECT qdata FROM eg_tests WHERE ID=%s" % test_id
                res = await connection.fetchrow(q)
                self.settings['log'].info(" ## DB_CALL: Got test question data for test_id = %s" % test_id)

        # Preparing data for dispatch
        data = [escape.json_decode(res[0])]
        # In tcy_questions this test_id corresponds to the js_filename from where it was picked.
        # Its only used for internal purpose and should never be exposed.
        data[0]['test_id'] = test_id
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        # Setting cookie
        cookie_data = "%s;%s" % (self.current_user, token)
        self.set_secure_cookie(
            "eg_test_session", cookie_data, expires_days=0.25)
        self.settings['log'].info(" >> Test session cookie set for user_id = %s and test_id = %s"%(self.current_user, test_id))
        self.write(escape.json_encode(data))


class TestEvaluation(BaseHandler):
    @authenticated
    async def post(self):
        submitted_data = escape.json_decode(self.request.body)
        ###########################
        # authentication
        cookie_data = self.get_secure_cookie(
            "eg_test_session", max_age_days=0.25)
        # Return if cookie data not set
        if not cookie_data:
            msg = 'cannot submit. test session cookie expired'
            self.settings['log'].info(msg)
            return self.write(msg)

        # Ensuring whether test_session cookie matches with authenticated values
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                token = await connection.fetchval('SELECT test_token FROM eg_test_session WHERE user_id=%s AND test_id=%s' %
                                                  (self.current_user, submitted_data['test_id']))
                self.settings['log'].info(" ## DB_CALL: For test submit authentication, getting test session cookie from database.")

        user_id, c_token = cookie_data.decode().split(";")
        if token != c_token or user_id != self.current_user:
            msg = 'cannot submit. test session / user_id not matching in cookie'
            self.settings['log'].info(msg)
            return self.write(msg)
        ##########################

        ##########################
        # 1. test evaluation : db call
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = 'SELECT qdata, answer FROM eg_tests WHERE ID=%s' % int(
                    submitted_data['test_id'])
                res = await connection.fetchrow(q)
                self.settings['log'].info(" ## DB_CALL: For test evaluation `qdata` & `answer` queried from database.")
        ##########################
        # 2. test evaluation: date reshaping for quick evaluation
        org_answers = escape.json_decode(res['answer'])
        marking_details = {x['sec_name']: [x['neg_mark'], x['q_mark']]
                           for x in escape.json_decode(res['qdata'])['sec_details']}
        submitted_data_reformed = {x['sec_name']: {y['qid']: y for y in x['sec_data']}
                                   for x in submitted_data['user_input']}
        ##########################
        # 3. test evaluation: started
        insight = dict()
        for sec_name in org_answers.keys():
            # Sectional Loop
            insight[sec_name] = {
                'not_attempted': 0,
                'not_answered': 0,
                'solve_later': 0,
                'correct': 0,
                'wrong': 0,
                'marks_scored': 0,
                'total_marks': 0
            }
            # Question Loop
            for qid, orig_arr_arr in org_answers[sec_name].items():
                user_input = submitted_data_reformed.get(
                    sec_name, dict()).get(qid)
                if user_input is None:
                    insight[sec_name]['not_attempted'] += 1
                else:
                    if 'ans_arr' in user_input:
                        for idx in user_input['ans_arr']:
                            idx = int(idx)
                            if idx < len(orig_arr_arr) and orig_arr_arr[idx]:
                                insight[sec_name]['correct'] += 1
                            else:
                                insight[sec_name]['wrong'] += 1
                    else:
                        if user_input['q_state'] == 1:
                            insight[sec_name]['solve_later'] += 1
                        elif user_input['q_state'] == 0:
                            insight[sec_name]['not_answered'] += 1
            insight[sec_name]['marks_scored'] = marking_details[sec_name][1] * insight[sec_name]['correct'] - \
                marking_details[sec_name][0] * insight[sec_name]['wrong']
            insight[sec_name]['total_marks'] = marking_details[sec_name][1] * \
                len(org_answers[sec_name].keys())
        ##########################

        ##########################
        # Delete active test token from eg_test_token & submit report in eg_user_report table
        insight = escape.json_encode(insight)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "DELETE FROM eg_test_session WHERE user_id=%s AND test_id=%s" % (
                    self.current_user, submitted_data['test_id'])
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Deleted test_session from database after successfull submission.")
                q = "INSERT INTO eg_user_report (user_id, test_id, report_insight) VALUES (%s, %s, '%s')" % (
                    self.current_user, submitted_data['test_id'], insight)
                await connection.execute(q)
                self.settings['log'].info(" ## DB_CALL: Added test report in database.")
        ##########################

###########################################################################################
###########################################################################################
# LOGIN API

class LoginHandler(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        username = data['username']
        password = data['password']
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT id FROM eg_users WHERE user_login='%s' AND user_pass='%s';" % (
                    username, password)
                user_id = await connection.fetchval(q)
                self.settings['log'].info(" ## DB_CALL: To verify username & password")
        if user_id:
            await self.set_current_user(user_id)
            self.write('1')
        else:
            self.write('0')


class LogoutHandler(BaseHandler):
    async def post(self):
        await self.logout_current_user()
        self.redirect("/")

###########################################################################################
