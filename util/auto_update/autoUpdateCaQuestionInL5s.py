import re
import asyncpg, asyncio, aiohttp
from collections import OrderedDict
from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
from tornado.web import escape

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def duplicateL5Data(connection, source_l5_id, new_l4_id):
    def removeQuestionsFromDS(source_l5_data):
        # Update Marking for qdata and sect_data
        qdata = escape.json_decode(source_l5_data['qdata'])
        answer = escape.json_decode(source_l5_data['answer'])
        sect_data = escape.json_decode(source_l5_data['sect_data'])
        # update sect_data marking
        for sec_id in sect_data.keys():
            sect_data[sec_id]['max_marks'] = 0
            sect_data[sec_id]['dist_pos'] = []
            sect_data[sec_id]['dist_neg'] = []

        # Update qdata
        for sec in qdata['sec_details']:
            sec['sec_questions'] = []
            if 'passages' in sec:
                sec['passages'] = {}

        # Update answer
        for sec_id in answer:
            answer[sec_id] = dict()

        return [source_l5_data['test_name'], escape.json_encode(qdata), escape.json_encode(answer), escape.json_encode(sect_data), source_l5_data['duration'], None]

    async with connection.transaction():
        # Update eg_tests
        q = '''
            SELECT test_name, qdata, answer, sect_data, duration, sol_passage
            FROM eg_tests WHERE ID = $1;
            '''
        source_l5_data = await connection.fetchrow(q, source_l5_id)
        modified_l5_data = removeQuestionsFromDS(source_l5_data)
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
                SELECT $1, 0, test_free, visibility, origin_source, popularity, lang_supported, origin_wl_id, custom_features, has_passage, 0, 0, NULL, 0, 0, NULL, 0, 0,
                    NULL, 0, NULL, FALSE, NULL, NULL, topic_wise_test, has_sol_passage
                FROM eg_test_meta WHERE ID = $2;
            '''
        await connection.execute(q, new_l5_id, source_l5_id)

    return new_l5_id

async def getUsedTopicTaggedQueSignature(pool, l2_id, l3_id, que_topic_id):
    '''
    This function is used to get the que_signatures of those question which are tagged with particular topic and used with particular L2 Or L3.
    We check within the L3 if we select the L2 for Book otherwise check within the L2.
    l2_id 1937 is using for Book Project.
    
    Notes: Here we skipp the archieved tests
    '''
    column_name, level_id = 'exam_id', l2_id
    if l2_id == 1937:
        column_name, level_id = 'parent_id', l3_id
    async with pool.acquire() as connection:
        # In below query we are grouping by que_signature because we don't want to get the same question ids
        q = '''
            SELECT DISTINCT EGQTM.que_signature FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = L5.ID
            WHERE L4.%s = $1 AND EGQTM.que_topic_id = $2 AND EGQTM.que_signature IS NOT NULL AND ETM.visibility != 5;
            ''' % column_name
        db_result_que_signatures = await connection.fetch(q, level_id, que_topic_id)
    
    return [_['que_signature'] for _ in db_result_que_signatures]


async def fetchQuestionList(pool, origin_wl_id, target_current_affairs_tag_ids_list):
    target_l3s_l3_tag_name = ['Mock Test', 'Sectional Test', 'Topic-Wise Test']

    optional_q, optional_q_args = list(), list()
    optional_argument_start_idx = 3

    skipped_l2_ids = [87, 1323, 1324, 1325]         # In this list we add those L2 ids where we don't want to update the CA questions
    if skipped_l2_ids:
        q = "L2.ID != ALL($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(skipped_l2_ids)

    if target_l3s_l3_tag_name:
        q = "ELT.tag_name_1 = ANY($%s::VARCHAR[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(target_l3s_l3_tag_name)

    optional_q = ' AND '.join(optional_q)
    mod_optional_q = " AND %s" % optional_q if optional_q else ""    

    async with pool.acquire() as connection:
        q = '''
            SELECT L4S.popularity, L2.ID AS l2_id, L3.ID AS l3_id, L4.ID AS l4_id, EGQTM.l5_id, ARRAY_AGG(DISTINCT (EGQTM.sec_id, EGQTM.q_id, EGQTM.difficulty_level, EGQTM.que_template, EGQTM.total_option, EGQTM.que_topic_id)) AS target_que_details
            FROM eg_global_question_tag_mapping AS EGQTM
            INNER JOIN eg_tests AS L5 ON L5.ID = EGQTM.l5_id
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_%s_section_subscription AS L4S ON L4S.ID = L4.ID
            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
            LEFT JOIN eg_l3_tag_name_mapping AS EGLTNM ON EGLTNM.l3_id = L3.ID
            LEFT JOIN eg_l3_tags AS ELT ON ELT.ID = EGLTNM.l3_tag_id
            WHERE EGQTM.que_signature IS NOT NULL AND EGQTM.difficulty_level IS NOT NULL AND EGQTM.que_topic_id = ANY($1::INT[]) AND ETM.origin_wl_id = $2 AND ETM.visibility = 9 AND EGQTM.last_updated < NOW() - INTERVAL '3 MONTHS' %s
            GROUP BY l2_id, L3.ID, l4_id, L4S.popularity, EGQTM.l5_id
            ORDER BY L4S.popularity ASC, EGQTM.l5_id DESC;
            ''' % (origin_wl_id, mod_optional_q)
        db_result_target_l5_data = await connection.fetch(q, target_current_affairs_tag_ids_list, origin_wl_id, *optional_q_args)

        structured_target_l5_data = OrderedDict()
        for target_l5_data in db_result_target_l5_data:
            structured_target_l5_data[target_l5_data['l5_id']] = {
                'l2_id': target_l5_data['l2_id'],
                'l3_id': target_l5_data['l3_id'],
                'l4_id': target_l5_data['l4_id'],
                'target_que_details': dict()
            }
            for q_id_list in target_l5_data['target_que_details']:
                target_que_sec_id, target_que_q_id, target_que_difficulty_level, target_que_que_template, target_que_total_option, target_que_que_topic_id = q_id_list
                if target_que_sec_id not in structured_target_l5_data[target_l5_data['l5_id']]['target_que_details']:
                    structured_target_l5_data[target_l5_data['l5_id']]['target_que_details'][target_que_sec_id] = dict()
                structured_target_l5_data[target_l5_data['l5_id']]['target_que_details'][target_que_sec_id][target_que_q_id] = [target_que_difficulty_level, target_que_que_template, target_que_total_option, target_que_que_topic_id]
        return structured_target_l5_data

async def getEgUserCookie(additional_user_auto_update_script):
	username = additional_user_auto_update_script['user_email']
	password = additional_user_auto_update_script['user_pass']

	request_url = "%s/api/v1/auth/login" %(getenv('HOME_URL'))
	data = '{"username":"%s","password":"%s"}' %(username, password)
	async with aiohttp.ClientSession() as session:
		res = await session.post(request_url, data=data)
		for cookie_header in res.headers.getall('Set-Cookie'):
			eg_user_cookie_val = re.findall('eg_user=(.*?);', cookie_header)
			if eg_user_cookie_val:
				break
	if len(eg_user_cookie_val):
		return eg_user_cookie_val[0].replace('"','')

async def updateCaQuestionInL5s(pool, target_l5_data, additional_user_auto_update_script):
    batch_size = 50
    target_l5_ids = list(target_l5_data.keys())
    total_target_l5_data = len(target_l5_data)
    for row_idx in range(0, total_target_l5_data, batch_size):
        curr_batch_rows = target_l5_ids[row_idx : row_idx + batch_size]
        for target_l5_id in curr_batch_rows:
            old_target_l5_id = target_l5_id
            target_l5_id_data = target_l5_data[target_l5_id]
            target_l4_id = target_l5_id_data['l4_id']

            async with pool.acquire() as connection:
                q = '''
                    SELECT L5.qdata, ETM.lang_supported
                    FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L5.ID = $1;
                    '''
                target_l5_qdata_and_lang_supported = await connection.fetchrow(q, target_l5_id)
                async with connection.transaction():
                    target_l5_id = await duplicateL5Data(connection, target_l5_id, target_l4_id)

            target_l5_qdata = escape.json_decode(target_l5_qdata_and_lang_supported['qdata'])
            target_l5_lang_supported = target_l5_qdata_and_lang_supported['lang_supported']

            target_que_details = target_l5_id_data['target_que_details']
            tag_id_and_total_used_que_mapping = dict()
            for sec_id, que_detail_list in target_que_details.items():
                for que_detail in que_detail_list.values():
                    target_l5_difficulty_level, target_l5_que_template, target_l5_que_total_option, target_current_affairs_tag_id = que_detail

                    if target_current_affairs_tag_id not in tag_id_and_total_used_que_mapping:
                        tag_id_and_total_used_que_mapping[target_current_affairs_tag_id] = dict()

                    if target_l5_difficulty_level not in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id]:
                        tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level] = dict()

                    if target_l5_que_template not in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level]:
                        tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template] = dict()

                    if target_l5_que_total_option not in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template]:
                        tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template][target_l5_que_total_option] = {
                            'total_que_requirement': 0,
                            'source_que_loc': []
                        }

                    tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template][target_l5_que_total_option]['total_que_requirement'] += 1
            
            for target_current_affairs_tag_id in tag_id_and_total_used_que_mapping:
                for target_l5_difficulty_level in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id]:
                    for target_l5_que_template in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level]:
                        for target_l5_que_total_option in tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template]:
                            total_question_required = tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template][target_l5_que_total_option]['total_que_requirement']
                            request_url = '%s/api/v1/generic_handler' % getenv('HOME_URL')
                            data = {
                                'action': 'fetch_questions_by_questions_topic_id',
                                'tag_id': target_current_affairs_tag_id,
                                'lang_supported': target_l5_lang_supported,
                                'difficulty_level': target_l5_difficulty_level,
                                'allowed_total_max_option': target_l5_que_total_option,
                                'l2_id': target_l5_id_data['l2_id'],
                                'l3_id': target_l5_id_data['l3_id'],
                                'que_template': escape.json_encode([target_l5_que_template]),
                                'selected_l2_exams': escape.json_encode([]),
                                'selected_l3_exams': escape.json_encode([]),
                                'selected_l4_exams': escape.json_encode([]),
                                'limit': total_question_required
                            }

                            print("Fetching latest question for l5_id", old_target_l5_id)
                            resp_data = dict()
                            async with aiohttp.ClientSession() as session:
                                resp = await session.get(request_url, data=data, allow_redirects=False)
                                if resp.status == 200:
                                    resp_data = await resp.json()
                                    source_que_data_location = resp_data['result']['data']
                                    tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template][target_l5_que_total_option]['source_que_loc'] = source_que_data_location


            section_wise_que_dist_data_json = dict()
            tag_ids_section_wise = dict()
            for target_l5_sec_idx, target_l5_sec in enumerate(target_l5_qdata['sec_details']):
                temp_que_dist_data_json = dict()
                tag_ids_selected_in_curr_sect_index = []
                for target_l5_qnode in target_l5_sec['sec_questions']:
                    source_que_data_location = None
                    source_l5_id = old_target_l5_id
                    source_sec_id = target_l5_sec['sec_id']
                    source_q_id = target_l5_qnode['qid']
                    total_options_allowed = len(list(target_l5_qnode['que'].values())[0]['q_option'])
                    target_current_affairs_tag_id = None

                    if source_sec_id in target_que_details and target_l5_qnode['qid'] in target_que_details[source_sec_id]:
                        target_l5_difficulty_level, target_l5_que_template, target_l5_que_total_option, target_current_affairs_tag_id = target_que_details[source_sec_id][target_l5_qnode['qid']]
                        total_options_allowed = target_l5_que_total_option

                        source_que_data_location = tag_id_and_total_used_que_mapping[target_current_affairs_tag_id][target_l5_difficulty_level][target_l5_que_template][target_l5_que_total_option]['source_que_loc']

                    tag_ids_selected_in_curr_sect_index.append(target_current_affairs_tag_id)
                    if source_que_data_location:
                        if not len(source_que_data_location[0]['qid']):
                            del source_que_data_location[0]
                        if len(source_que_data_location):
                            first_source_que_data_location = source_que_data_location[0]
                            source_l5_id, source_sec_id, source_q_id = first_source_que_data_location['l5_id'], first_source_que_data_location['sec_id'], first_source_que_data_location['qid'][0]
                            del source_que_data_location[0]['qid'][0]
                        else:
                            print('|_ No latest question found for the same question requirement')
                    else:
                        print('|_ No latest question found for the same question requirement')

                    if source_l5_id not in temp_que_dist_data_json:
                        temp_que_dist_data_json[source_l5_id] = dict()
                    if source_sec_id not in temp_que_dist_data_json[source_l5_id]:
                        temp_que_dist_data_json[source_l5_id][source_sec_id] = {
                            "destination_section_id": target_l5_sec_idx,
                            "qid": list(),
                            "allowed_total_option": total_options_allowed
                        }
                    temp_que_dist_data_json[source_l5_id][source_sec_id]['qid'].append([source_q_id, [target_l5_qnode['max_marks'], target_l5_qnode['neg_marks']], None, target_current_affairs_tag_id])
                section_wise_que_dist_data_json[target_l5_sec_idx] = temp_que_dist_data_json
                tag_ids_section_wise[target_l5_sec_idx] = list(set(tag_ids_selected_in_curr_sect_index))
            data = {
                'L4': target_l4_id,
                'l5_id': target_l5_id,
                'que_dist_data_json': escape.json_encode(section_wise_que_dist_data_json),
                'tag_ids_section_wise': escape.json_encode(tag_ids_section_wise)
            }
            dynamic_test_creation_url = "%s/wl_admin/content/dynamic_test_creation?action=test_create&test_mode=que_topic_test" % getenv('HOME_URL')
            cookie = {
                'eg_user': await getEgUserCookie(additional_user_auto_update_script)
            }
            async with aiohttp.ClientSession(cookies=cookie) as session:
                resp = await session.post(dynamic_test_creation_url, data=data, allow_redirects=False)
                if resp.status == 200:
                    res_data = await resp.json()
                    if res_data['status']:
                        async with pool.acquire() as connection:
                            async with connection.transaction():
                                q = '''
                                    UPDATE eg_test_meta SET visibility = 0 WHERE ID = $1;
                                    '''
                                await connection.execute(q, old_target_l5_id)
                                q = '''
                                    UPDATE eg_book_data SET test_id = $1 WHERE test_id = $2;
                                    '''
                                await connection.execute(q, target_l5_id, old_target_l5_id)
                    else:
                        async with pool.acquire() as connection:
                            async with connection.transaction():
                                q = '''
                                    DELETE FROM eg_test_meta WHERE ID = $1;
                                    '''
                                await connection.execute(q, target_l5_id)
                                q = '''
                                    DELETE FROM eg_tests WHERE ID = $1;
                                    '''
                                await connection.execute(q, target_l5_id)
                        print(res_data['msg'])
                else:
                    print("Something went wrong while creating test, please try again later.")

        print('>> Total L5 Updated: %s/%s' % ( (row_idx+ len(curr_batch_rows)), total_target_l5_data))
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    origin_wl_id = 1

    '''
    All current affairs tag ids and their names:


    id     |             tag_name
    -------+-----------------------------------
    63     |  Awards and Honours
    113    |  Sports and Games
    126    |  Economics
    443    |  Current Affairs
    834    |  Defence
    870    |  Science and Technology
    2048   |  Famous personalities
    2364   |  Banking Awareness
    2374   |  Books and Authors
    2659   |  Index and Report
    2710   |  Latest Appointments
    3005   |  Current Affairs of Rajasthan
    3122   |  Current affairs of Haryana
    3132   |  Current Affair (Eighteen)
    3133   |  Current Affair XVIII
    3134   |  Current Affair XV
    3249   |  Current Affairs of Maharastra
    3290   |  Current Affairs of Jammu Kashmir
    3293   |  Current affairs of Uttarakhand
    3318   |  Current Affairs in Agriculture
    3476   |  Current Affairs of Bihar
    3477   |  Current Affairs of Tamil Nadu
    3660   |  current affairs in Chhattisgarh
    3935   |  Current Affairs of Odisha
    4244   |  Current Affairs of Nagaland
    4426   |  Current Affairs of Madhya Pradesh
    4443   |  Current affairs of Jharkhand
    4597   |  Current Affairs (Uttar Pradesh)
    7026   |  National and International Events
    '''
    target_current_affairs_tag_ids_list = [63, 113, 126, 443, 834, 870, 2048, 2364, 2374, 2659, 2710, 3005, 3122, 3132, 3133, 3134, 3249, 3290, 3293, 3318, 3476, 3477, 3660, 3935, 4244, 4426, 4443, 4597, 7026]

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value FROM eg_general_configurations_data
            WHERE meta_key = 'additional_user_auto_update_script'
            '''
        additional_user_auto_update_script = await connection.fetchval(q)
    if not additional_user_auto_update_script:
        print('Additional user is not created for auto update script')
        return

    additional_user_auto_update_script = escape.json_decode(additional_user_auto_update_script)
    structured_target_l5_data = await fetchQuestionList(pool, origin_wl_id, target_current_affairs_tag_ids_list)
    await updateCaQuestionInL5s(pool, structured_target_l5_data, additional_user_auto_update_script)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())