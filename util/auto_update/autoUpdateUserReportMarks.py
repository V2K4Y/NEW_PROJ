import os
import asyncpg, asyncio
from dotenv import load_dotenv
from tornado import escape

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

async def updateUserReport():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    for wlc in wl_clients:
        async with pool.acquire() as connection:
            q = "SELECT id FROM eg_%s_user_report" % wlc['id']
            report_ids = await connection.fetch(q)
        report_ids = [_['id'] for _ in report_ids]
        await updateReportMarksInBatches(pool, report_ids, wlc['id'])
        print("User report updated for: %s" % wlc['domain'])


async def updateReportMarksInBatches(pool, report_ids, wl_client_id):
    batch_size = 100
    for idx in range(0, len(report_ids), batch_size):
        curr_batch_report_ids = report_ids[idx : idx + batch_size]
        reports_ids_for_update = []
        # Get report only report data to check which report to update marks
        async with pool.acquire() as connection:
            q = '''
                SELECT EUR.id, EUR.marks_scored, ET.sect_data
                FROM eg_%s_user_report AS EUR
                INNER JOIN eg_tests AS ET ON ET.ID = EUR.test_id
                WHERE EUR.ID = ANY($1::INT[])
                ''' % wl_client_id
            curr_batch_reports = await connection.fetch(q, curr_batch_report_ids)
        for sect_report_data in curr_batch_reports:
            test_total_marks = 0
            for sec_total_marks in escape.json_decode(sect_report_data["sect_data"]).values():
                test_total_marks += sec_total_marks['max_marks']
            # If mark scored by user greater than test total marks then update actual marks after calculate
            if sect_report_data['marks_scored'] >= test_total_marks:
                reports_ids_for_update.append(sect_report_data['id'])
                print(">>>>>>>>>>>>>>>>>>>>>>>  report to update (report_id - %s, marks_scored - %s, total_marks - %s)" % (sect_report_data['id'], sect_report_data['marks_scored'], test_total_marks))
        async with pool.acquire() as connection:
            q = '''
                SELECT EUR.id AS report_id, EUR.marks_scored, EUR.report_insight, EUR.default_language, EUR.time_taken, ET.qdata, ET.sect_data, ET.answer
                FROM eg_%s_user_report AS EUR
                INNER JOIN eg_tests AS ET ON ET.ID = EUR.test_id
                WHERE EUR.ID = ANY($1::INT[]);
                ''' % wl_client_id
            report_details = await connection.fetch(q, reports_ids_for_update)

        # Store current batch update report_data and ranks_data
        current_batch_update_reports_data, current_batch_update_ranks_data = [], []
        for report_data in report_details:
            rep_insight = escape.json_decode(report_data['report_insight'])
            default_language = report_data["default_language"]
            qdata_decoded = escape.json_decode(report_data['qdata'])
            org_answers = escape.json_decode(report_data['answer'])
            sec_meta_data = escape.json_decode(report_data['sect_data'])
            # Check if pertial marking is disabled or not
            disable_partial_marking = qdata_decoded.get('disable_partial_marking')
            # This will be later used to retrieve the order of the section

            sect_details = {sec_data['sec_id']: {que['qid']: que for que in sec_data['sec_questions']} for sec_data in qdata_decoded['sec_details']}
            sec_id_order_idx_map = {sec['sec_id']: idx_sec for idx_sec, sec in enumerate(qdata_decoded['sec_details'])}
            # This will make the test evaluation easy
            qdata_reformed = {
                x['sec_id']: {
                    'sec_name': x['sec_name'][default_language],
                    'sec_questions': { y['qid']: [ y['max_marks'], y['neg_marks'], y['qtmpl'] ] for y in x['sec_questions'] }
                } for x in qdata_decoded['sec_details']
            }

            # Prepare dict for user unput
            submitted_data_reformed = {}
            for sec_id, sec_report in rep_insight.items():
                submitted_data_reformed[sec_id] = {}
                for q_id, q_data in sec_report['user_input'].items():
                    if q_id in sect_details[sec_id].keys():
                        submitted_data_reformed[sec_id][q_id] = {'lang_code': q_data[3], "qid": q_id, "qtmpl": sect_details[sec_id][q_id]['qtmpl'], "ques_timer": q_data[4], 'q_state': 0}
                        if q_data[2]:
                            submitted_data_reformed[sec_id][q_id]['ans_arr'] = q_data[2]

            report_id = report_data['report_id']
            ##########################
            # 3. test evaluation: started
            insight, marks_scored_total, visited_questions_count = dict(), 0, 0
            for sec_id in org_answers.keys():
                if sec_id not in submitted_data_reformed:
                    continue
                # Sectional Loop
                insight[sec_id] = {
                    'sec_name': qdata_reformed[sec_id]['sec_name'],
                    'not_visited': 0,
                    'not_answered': 0,
                    'solve_later': 0,
                    'correct': 0,
                    'wrong': 0,
                    'marks_scored': 0,
                    'total_marks': sec_meta_data[sec_id]['max_marks'],
                    'total_questions': sec_meta_data[sec_id]['q_count'],
                    'user_input': dict(),                       # {'qid_1': [0, [1], [2], 1, 56], 'qid_2': [1, [3], [3], 2, 56]}  #For template 1, 2, 3: [correct/wrong, [orig_ans], [wrong_answer], lang_code, ques_timer]  #For template 4, 5: [correct/wrong, orig_ans, wrong_answer, lang_code, ques_timer]
                    'sec_idx': sec_id_order_idx_map[sec_id],    # This key will be later to sort the sections in correct order for rendering
                    'time_taken': 0
                }
                # Question Loop
                for qid, orig_ans_arr in org_answers[sec_id].items():
                    user_input = submitted_data_reformed.get(sec_id, dict()).get(qid)
                    if user_input is None:
                        insight[sec_id]['not_visited'] += 1
                    else:
                        lang_code = str(user_input['lang_code'])
                        '''
                        1, 2, 3 : 4 options, multi-tick, true/false
                        4       : Subjective numeric
                        5       : subjective non numeric
                        '''
                        qtmpl = qdata_reformed[sec_id]['sec_questions'][qid][2]

                        if 'ans_arr' in user_input:
                            '''
                            Some design choices to be aware of regarding 'ans_arr':
                                1. For consistency, always array is expected from: user_input['ans_arr']
                                This is saved as in the same form in report insight.
                                So across all API calls (test evaluation, receiving submitted data later, ...) same idea has to be carried.
                            '''

                            all_correct = True
                            orig_ans_arr_mod = []
                            if qtmpl in [1, 3]:
                                orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                                if len(orig_ans_arr_mod) != len(user_input['ans_arr']):
                                    all_correct = False
                                else:
                                    for idx in user_input['ans_arr']:
                                        if int(idx) not in orig_ans_arr_mod:
                                            all_correct = False
                                            break
                            if qtmpl == 2:
                                orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                                correct_count = 0
                                for idx in user_input['ans_arr']:
                                    if int(idx) in orig_ans_arr_mod:
                                        correct_count += 1
                                # If Any wrong answer is marked
                                if len(user_input['ans_arr'])-correct_count > 0:
                                    all_correct = False
                                else:
                                    if disable_partial_marking:
                                        if correct_count != len(orig_ans_arr_mod):
                                            # Only if partial marking is disabled & all the right answers are not marked
                                            all_correct = False
                                    else:
                                        if 0 < correct_count < len(orig_ans_arr_mod):
                                            # Only if partial marking is not disabled & no wrong answer is marked and its not exactly same as the original answer
                                            # In short: Partially correct with no combination of wrong
                                            max_mark = qdata_reformed[sec_id]['sec_questions'][qid][0]
                                            qdata_reformed[sec_id]['sec_questions'][qid][0] = (correct_count * max_mark)/len(orig_ans_arr_mod)          
                            elif qtmpl == 4:
                                orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                                # Temporary check to ensure compliance
                                if not isinstance(user_input['ans_arr'], list):
                                    return print("qtmpl 4 should be array")
                                user_input_ans = float(user_input['ans_arr'][0])
                                if not(float(orig_ans_arr_mod[0]) <= user_input_ans <= float(orig_ans_arr_mod[1])):
                                    all_correct = False
                            elif qtmpl == 5:
                                orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                                # Temporary check to ensure compliance
                                if not isinstance(user_input['ans_arr'], list):
                                    return print("qtmpl 5 should be array")
                                user_input_ans = str(user_input['ans_arr'][0])
                                if user_input_ans != orig_ans_arr_mod[0]:
                                    all_correct = False
                            if all_correct:
                                insight[sec_id]['correct'] += 1
                                insight[sec_id]['marks_scored'] += qdata_reformed[sec_id]['sec_questions'][qid][0]
                                insight[sec_id]['user_input'][qid] = [1, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer']]
                            else:
                                insight[sec_id]['wrong'] += 1
                                insight[sec_id]['marks_scored'] -= qdata_reformed[sec_id]['sec_questions'][qid][1]
                                insight[sec_id]['user_input'][qid] = [0, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer']]

                        else:
                            # Getting the original answer or answers of a question according to question template
                            orig_ans_arr_mod = []
                            if qtmpl in [1, 3]:
                                orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                            elif qtmpl == 2:
                                orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                            elif qtmpl == 4:
                                orig_ans_arr_mod = orig_ans_arr[lang_code][0]
                            elif qtmpl == 5:
                                orig_ans_arr_mod = orig_ans_arr[lang_code][0]

                            if user_input['q_state'] == 1:
                                insight[sec_id]['solve_later'] += 1
                            elif user_input['q_state'] == 0:
                                insight[sec_id]['not_answered'] += 1

                            insight[sec_id]['user_input'][qid] = [None, orig_ans_arr_mod, None, lang_code, user_input['ques_timer']]

                        insight[sec_id]['time_taken'] += user_input['ques_timer']           # Aggregating time taken in current section

                marks_scored_total += insight[sec_id]['marks_scored']
                visited_questions_count += len(insight[sec_id]['user_input'])
            ##########################
            current_batch_update_reports_data.append([marks_scored_total, escape.json_encode(insight), report_id])
            current_batch_update_ranks_data.append([marks_scored_total, report_id])
        ##########################
        if current_batch_update_reports_data:
            # Update report in eg_user_report
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        UPDATE eg_%s_user_report
                        SET marks_scored = $1, report_insight = $2
                        WHERE ID = $3;
                        ''' % wl_client_id
                    await connection.executemany(q, current_batch_update_reports_data)
                    print(" ## DB_CALL: Added test report in database")
                    # Update eg_ranker table
                    q = "UPDATE eg_%s_ranker SET marks_scored = $1 WHERE report_id = $2;" % wl_client_id
                    await connection.executemany(q, current_batch_update_ranks_data)
                    print(" ## DB_CALL: Updated in eg_ranker.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(updateUserReport())