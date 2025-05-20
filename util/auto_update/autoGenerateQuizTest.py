import os, json, random
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz
from uuid import uuid4
from dotenv import load_dotenv


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def calculateLocalDate():
    # Calculate Local Date
    current_utc_time = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    current_local_time = current_utc_time.astimezone(tz=tz.gettz('Asia/Kolkata'))
    current_local_date = current_local_time.strftime("%d/%b/%Y")
    return current_local_date


async def getL5IdsUningL3IdAccordingToLangSupport(pool, origin_wl_id, L2_id, lang_supported):
    '''
    This function retrives L5 ids according to L3 id and language
    '''
    json_lang_supported = json.dumps(lang_supported)
    lang_supported_query = '''ETM.lang_supported = '%s' ''' % json_lang_supported
    if len(lang_supported) > 1:
        # To reverse the lang list
        lang_supported.sort()
        json_reversed_lang_supported= json.dumps(lang_supported)
        lang_supported_query = '''(%s OR ETM.lang_supported = '%s')''' % (lang_supported_query, json_reversed_lang_supported)
    async with pool.acquire() as connection:
        q = '''
            SELECT L3.ID AS l3_id, LTNM.l3_tag_id, (ARRAY_REMOVE(ARRAY_AGG(DISTINCT CASE WHEN LTNM.l3_tag_id = 5 THEN L5.ID END), NULL)) AS ca_l5_ids, (ARRAY_REMOVE(ARRAY_AGG(DISTINCT CASE WHEN LTNM.l3_tag_id != 5 THEN L5.ID END), NULL)) AS non_ca_l5_ids
            FROM eg_sections AS L3
            INNER JOIN eg_l3_tag_name_mapping AS LTNM ON LTNM.l3_id = L3.ID
            INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
            INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
            INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            WHERE L3.exam_id = $1 AND ETM.visibility = 9 AND ETM.origin_wl_id = $2 AND LTNM.l3_tag_id NOT IN (4, 11) AND %s
            GROUP BY L3.ID, LTNM.l3_tag_id;
            ''' % (origin_wl_id, lang_supported_query)
        l3_l5_id_data = await connection.fetch(q, L2_id, origin_wl_id)
    return l3_l5_id_data


async def generateQuizzesForWlClients(pool, origin_wl_id, l2_wise_time_per_question):
    async with pool.acquire() as connection:
        # Get all L2_ids and L2_names
        q = '''
            SELECT EE.ID, COALESCE(EES.exam_name, EE.exam_name) AS exam_name
            FROM eg_exams AS EE
            INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID=EE.ID
            WHERE EE.level=2;
            ''' % origin_wl_id
        l2_exam_details = await connection.fetch(q)
    
    batch_size = 50
    for st_idx in range(0, len(l2_exam_details), batch_size):
        curr_batch_l2_exam_details = l2_exam_details[st_idx : st_idx + batch_size]
        for idx_l2, node_l2 in enumerate(curr_batch_l2_exam_details):
            # Initilizing the base variables
            questions, answers = list(), dict()
            questions_count_limit = 20      # Current question limit
            max_l5_limit = 20               # Max L5s will be used to generate a quiz
            lang_supported = ['1','2']      # Preference for dual languge quiz
            skip_current_l2 = False         # Skip the current L2
            save_ids_data = []              # List of ids data(qid, sect_id and test_id) to save in eg_generated_quiz_ids_data table
            '''
            We are picking random L5s and questions from those L5s to create a quiz according to the question count limit we have assigned.
            This algorithm chooses some L5 to pick some random questions according to L3 form the current L2 according to some conditions.
            The conditions are as follows:
                • Does not have Iframe
                • Does not have passage
                • 'qtmpl' must be 1 or 3
                • Did not used in previous quizes
            If some of L5 is being skipped according to the above condition then the total no of questions will not fulfill the limit of the assigned question count.
            So we run that algorithm for maximum 5 times to fullfill the current question limit.
            Alter that if the picked question count is less than the assigned question count then skip that L2.
            '''
            trial_count = 0             # The no of trials for random picking of L5 and questions of an L2 
            async with pool.acquire() as connection:
                # Get the questions ids, which have used to make previous quizes
                q = 'SELECT used_questions FROM eg_quiz_used_question WHERE l2_id=$1;'
                used_questions_raw = await connection.fetchval(q, node_l2['id'])
                if used_questions_raw is not None:
                    used_questions = json.loads(used_questions_raw)
                else:
                    used_questions = dict()
                # Get L5 ids with two languages
                l3_l5_data = await getL5IdsUningL3IdAccordingToLangSupport(pool, origin_wl_id, node_l2['id'], lang_supported)
                if not l3_l5_data:
                    # If current L2 does not content any dual langage suppoted L5 the set the langage preference to ENG
                    lang_supported = ['1']
                    l3_l5_data = await getL5IdsUningL3IdAccordingToLangSupport(pool, origin_wl_id, node_l2['id'], lang_supported)
                if l3_l5_data:
                    # Calculate how many L5s are needed per L3
                    original_l5_limit_per_l3 = max(1, (max_l5_limit // len(l3_l5_data)))

                    while len(questions) < questions_count_limit and not skip_current_l2:
                        selected_l5_ids = list()
                        # Selected random L5 Ids
                        for L3 in l3_l5_data:
                            l5_ids_in_l3 = sorted(L3['ca_l5_ids'], reverse=True)[0:10] + L3['non_ca_l5_ids']
                            # Updating L5 limit according to L5 counts in current L3
                            current_l5_limit_per_l3 = min(len(l5_ids_in_l3), original_l5_limit_per_l3)
                            random_l5_ids_of_l3 = random.sample(l5_ids_in_l3, current_l5_limit_per_l3)
                            selected_l5_ids.extend(random_l5_ids_of_l3)
                        # Get L5 details of those randomly selected L5s
                        q = '''
                            SELECT ET.ID, ET.qdata, ET.answer, ET.sect_data
                            FROM eg_tests AS ET
                            INNER JOIN eg_test_meta AS ETM ON ETM.ID=ET.ID
                            WHERE ET.ID=ANY($1::INT[])
                            ORDER BY ETM.date_created DESC;
                            '''
                        selected_l5_ids_data = await connection.fetch(q, selected_l5_ids)
                        # Calculate the question limit per L5
                        question_limit_per_l5 = max(1, (questions_count_limit//len(selected_l5_ids)))
                        for l5_data in selected_l5_ids_data:
                            # Break this loop if the selected questions count is equal to questions_count_limit
                            if len(questions) >= questions_count_limit:
                                break
                            l5_id = str(l5_data['id'])
                            # Decode the sect_meta
                            sect_data = json.loads(l5_data['sect_data'])
                            # Randomly select one section from the selected test
                            random_single_section_id = random.sample(sect_data.keys(), 1)[0]
                            random_single_section_data = sect_data[random_single_section_id]
                            if random_single_section_data['q_count'] > 0:
                                # Decode qdata
                                qdata = json.loads(l5_data['qdata'])
                                # Decode answer
                                answer = json.loads(l5_data['answer'])
                                # Get the section details of the randomly selected section
                                single_section_data = list(filter(lambda x: x['sec_id'] == random_single_section_id, qdata['sec_details']))[0]
                                # Remove the questions form the selected section if those questions are already used to make quizes, do have iframe and qtmpl is not 1 or 3 & do have passage
                                if l5_id in used_questions:
                                    # When the current L5 already used to make quizes
                                    single_section_questions = list(filter(lambda x: x['qid'] not in used_questions[l5_id] and not x.get('fname') and not x.get('pid') and (x.get('qtmpl') == 1 or x.get('qtmpl') == 3), single_section_data['sec_questions']))
                                else:
                                    # Add current l5_id into used_question
                                    used_questions[l5_id] = list()
                                    single_section_questions = list(filter(lambda x: not x.get('fname') and not x.get('pid') and (x.get('qtmpl') == 1 or x.get('qtmpl') == 3), single_section_data['sec_questions']))
                                # if remaining questions count is greter than question_limit_per_l5 then proceed next 
                                if len(single_section_questions) >= question_limit_per_l5:
                                    # Chose random questions from the remaining questions
                                    random_questions = random.sample(single_section_questions, question_limit_per_l5)
                                    for random_question in random_questions:
                                        # Break this loop if the selected questions count is equal to questions_count_limit
                                        if len(questions) >= questions_count_limit:
                                            break
                                        # calculating the order sign for shuffling
                                        random_question['order_sign'] = [len(questions), len(questions)]
                                        # Remove positive and negative marks from question lavel
                                        # So the diversity of multiple marks marking is not possible in a single section
                                        del random_question['max_marks'], random_question['neg_marks']
                                        # Check selected question answer, update test details in the error log file
                                        try:
                                            answers[random_question['qid']] = answer[random_single_section_id][random_question['qid']]
                                        except KeyError:
                                            utc_timestamp = datetime.utcnow()
                                            error_msg = "Missing Answers : Client ID :- %s\t(Test ID :- %s)\n%s\n\n" % (origin_wl_id, l5_id, utc_timestamp)
                                            error_holding_file_path = '../../static/media/wl_client/257784/answers_missing_in_test.log'
                                            if not os.path.exists(error_holding_file_path):
                                                os.mkdir('../../static/media/wl_client/257784')
                                            with open(error_holding_file_path, 'a', encoding="utf-8") as f:                # Logging in static folder for easy accessibility and added a random number in the path to prevent unauthorized access
                                                f.write(error_msg)
                                            continue
                                        questions.append(random_question)
                                        used_questions[l5_id].append(random_question['qid'])
                                        save_ids_data.append([random_question['qid'], int(l5_id), random_single_section_id])
                        # Trial count increment
                        trial_count += 1
                        # If the selected question count is less than questions_count_limit after using 4 trial for a spefic L2 then skip that L2
                        if trial_count > 4 and len(questions) < questions_count_limit:
                            if trial_count == 5 :
                               # Use a transaction to delete the row from eg_quiz_used_question based on l2_id
                                async with connection.transaction():
                                    q = 'DELETE FROM eg_quiz_used_question WHERE l2_id = $1;'
                                    await connection.execute(q, node_l2['id'])
                                used_questions = dict()
                            elif trial_count > 8:
                                skip_current_l2 = True
                else:
                    # Skip the current L2 if there is no L5 available matched with current condition
                    skip_current_l2 = True
            if not skip_current_l2:
                quiz_visibility = 9     # This decides the visibility of the current quiz.
                # Formatting quiz data for inserting into database
                quiz_name_date_suffix = calculateLocalDate()
                # time_per_question varies according to the L2 stored in a l2_wise_time_per_question. Default quiz time will be still 30 seconds for each question
                time_per_question = 30 if node_l2['id'] not in l2_wise_time_per_question else l2_wise_time_per_question[node_l2['id']]
                positive_marks_per_question, negative_marks_per_question = 1, 0.25
                total_marks = len(questions) * positive_marks_per_question
                quiz_duration = len(questions) * time_per_question
                quiz_table_column_data = {
                    'quiz_name': '%s - Quiz (%s)' % (node_l2['exam_name'], quiz_name_date_suffix),
                    'qdata': { 
                        'sec_details': []
                    },
                    'answer': dict(),
                    'sect_data': dict(),
                    'duration': quiz_duration,
                    'section_id': uuid4().hex
                }
                sec_id = uuid4().hex
                sec_name = {key : '%s - quiz' % node_l2['exam_name'] for key in lang_supported}
                section_details = {
                    'sec_id': sec_id,
                    'sec_name': sec_name,
                    'sec_questions': questions,
                    'que_pos_marks': positive_marks_per_question,
                    'que_neg_marks': negative_marks_per_question,
                    'shuffling': True
                }
                answer_details = {sec_id: answers}
                '''
                Removed dist_pos, dist_neg, slug_pos, slug_neg from sect_data.
                These keys are not needed in quiz.
                '''
                sect_data = {
                    sec_id: {
                        'sec_name': sec_name,
                        'max_marks': total_marks,
                        'q_count': len(questions)
                    }
                }
                quiz_table_column_data['qdata']['sec_details'].append(section_details)
                quiz_table_column_data['qdata'] = json.dumps(quiz_table_column_data['qdata'])
                quiz_table_column_data['answer'] = json.dumps(answer_details)
                quiz_table_column_data['sect_data'] = json.dumps(sect_data)

                async with pool.acquire() as connection:
                    async with connection.transaction():
                        # Insert into eg_quizes
                        q = "INSERT INTO eg_quizes(quiz_name, qdata, answer, sect_data, duration, l2_id) VALUES($1, $2, $3, $4, $5, $6) RETURNING ID;"
                        quiz_id = await connection.fetchval(q, quiz_table_column_data['quiz_name'], quiz_table_column_data['qdata'], quiz_table_column_data['answer'], quiz_table_column_data['sect_data'], quiz_table_column_data['duration'], node_l2['id'])
                        # Update eg_quiz_meta
                        q = "INSERT INTO eg_quiz_meta(ID, origin_wl_id, visibility, lang_supported) VALUES($1, $2, $3, $4);"
                        await connection.execute(q, quiz_id, origin_wl_id, quiz_visibility, json.dumps(lang_supported))
                        # Update eg_quiz_used_question
                        q = '''
                            INSERT INTO eg_quiz_used_question (l2_id, used_questions) 
                            VALUES ($1, $2)
                            ON CONFLICT (l2_id) DO UPDATE 
                            SET used_questions = excluded.used_questions;
                            '''
                        await connection.execute(q, node_l2['id'], json.dumps(used_questions))
                        
                        # Add returned quiz_id to the lists
                        for ids_list in save_ids_data:
                            ids_list.append(quiz_id)
                        q = '''
                            INSERT INTO eg_generated_quiz_ids_data (q_id, test_id, section_id, quiz_id)
                            VALUES ($1, $2, $3, $4)
                            ON CONFLICT
                            DO NOTHING;
                            '''
                        await connection.executemany(q, save_ids_data)
            else:
                print('Skipped L2 Id: %s' % node_l2['id'])
            print('Added Quiz: %s/%s' % ((st_idx + idx_l2 + 1), len(l2_exam_details)), end='\r')
            
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoGenerateQuizTest.py';"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return
    
    # Hardcoded privileged client ID here
    privileged_client_id = 1
    # Gnenerate quiz with variable time with L2 wise using the variable l2_wise_time_per_question
    l2_wise_time_per_question = {
        290 : 150                       # L2 - JEE Main Advanced per question count is 2.5 minutes (150 seconds)
    }
    async with pool.acquire() as connection:
        # This query selects the clients which have meta key 'show_client_owned_content_quiz' present and privileged clients since we have to generate quizes for those clients.
        q = '''
            SELECT DISTINCT EWC.ID FROM eg_whitelabel_clients AS EWC
            INNER JOIN eg_whitelabel_client_features AS ECF ON ECF.client_id = EWC.ID
            WHERE ECF.meta_key = 'show_client_owned_content_quiz' OR EWC.ID = $1
            ORDER BY ID;
            '''
        db_result_wl_clients = await connection.fetch(q, privileged_client_id)
    for wlc in db_result_wl_clients:
        print('>> Generating quizzes for Client Id: %s' % wlc['id'])
        await generateQuizzesForWlClients(pool, wlc['id'], l2_wise_time_per_question)

    # Update the cron last run date
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())