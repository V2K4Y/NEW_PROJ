import re
from tornado.web import escape
from random import uniform, randint


async def dumpTestJsonData(connection, test_id_section_map, book_extra_details):
    # Function is used to create the dump of test json data
    test_json_data = dict()
    test_ids = test_id_section_map.keys()
    q = '''
        SELECT ID, qdata, answer, sect_data, sol_passage
        FROM eg_tests
        WHERE ID = ANY($1::INT[]);
        '''
    db_result_test_data = await connection.fetch(q, test_ids)

    l5_l2_name_map = dict()
    q = '''
        SELECT L5.ID as l5_id, L5.test_name, L2.exam_name
        FROM eg_tests AS L5
        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
        INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
        INNER JOIN eg_exams as L2 ON L2.ID = L3.exam_id
        WHERE L5.ID = ANY($1::INT[]);
        '''
    db_result_l5_l2_data = await connection.fetch(q, test_ids)
    for row in db_result_l5_l2_data:
        l5_l2_name_map[row['l5_id']] = ((row['test_name'], row['exam_name']))

    prev_year_l5_sec_q_id_and_l2_name_map = dict()
    if book_extra_details.get("print_previous_year"):
        q = '''
            SELECT L5.ID
            FROM eg_tests as L5
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            INNER JOIN eg_l3_tag_name_mapping AS TNM ON TNM.l3_id = L3.ID
            INNER JOIN eg_l3_tags AS L3T ON L3T.ID = TNM.l3_tag_id
            WHERE L3T.tag_name_1 != 'Previous Year Paper' AND L5.ID = ANY($1::INT[]);
            '''
        db_res_non_pyp_ids = await connection.fetch(q, test_ids)
        non_pyp_test_ids = [_['id'] for _ in db_res_non_pyp_ids]
        pyp_test_ids = list(set(test_ids).difference(non_pyp_test_ids))
        # PYP data of 1937 id is removed because it is an internal use only so no need of this id's data.
        skip_L2_ids = [1937]
        q = '''
            SELECT L2.exam_name AS l2_name, L5.test_name AS l5_name, EQTM.l5_id AS l5_id, EQTM.sec_id, EQTM.q_id
            FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            INNER JOIN eg_global_question_tag_mapping AS QTM ON QTM.l5_id = L5.ID
            INNER JOIN eg_global_question_tag_mapping AS EQTM ON EQTM.que_signature = QTM.que_signature
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
            INNER JOIN eg_l3_tag_name_mapping AS TNM ON TNM.l3_id = L3.ID
            INNER JOIN eg_l3_tags AS L3T ON L3T.ID = TNM.l3_tag_id
            INNER JOIN eg_exams as L2 ON L2.ID = L3.exam_id
            WHERE L3T.tag_name_1 = 'Previous Year Paper' AND ETM.visibility = 9 AND L5.ID != ALL($2::INT[]) AND L5.ID != EQTM.l5_id AND EQTM.l5_id = ANY($1::INT[]) AND L2.ID != ALL($3::INT[]);
            '''
        db_result_book_prev_year_data = await connection.fetch(q, non_pyp_test_ids, pyp_test_ids, skip_L2_ids)
        for row in db_result_book_prev_year_data:
            prev_exam_year = None
            curr_test_name, curr_test_l2_name = l5_l2_name_map[row['l5_id']]
            if re.search('\d{4}', row['l5_name']):
                prev_exam_year = re.search('\d{4}', row['l5_name']).group()

            if prev_exam_year is not None:
                if row['l2_name'] == curr_test_l2_name:
                    if re.search('\d{4}', curr_test_name):
                        if re.search('\d{4}', curr_test_name).group() == prev_exam_year:
                            continue
                if row['l5_id'] not in prev_year_l5_sec_q_id_and_l2_name_map:
                    prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']] = dict()
                if row['sec_id'] not in prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']]:
                    prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']][row['sec_id']] = dict()
                if row['q_id'] not in prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']][row['sec_id']]:
                    prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']][row['sec_id']][row['q_id']] = set()
                prev_year_l5_sec_q_id_and_l2_name_map[row['l5_id']][row['sec_id']][row['q_id']].add((row['l2_name'], prev_exam_year))

    for test in db_result_test_data:
        test_id = test['id']
        test_json_data[test_id] = dict()
        qdata = escape.json_decode(test['qdata'])
        test_sections = escape.json_decode(test_id_section_map[test_id]) if test_id_section_map[test_id] else None
        if test_sections is not None:
            '''
            Here we use range(len(qdata['sec_details']) - 1, -1, -1) because need to delete some section ids inside qdata that's why we reverse the list and pop the data 
            '''
            for idx in range(len(qdata['sec_details']) - 1, -1, -1):
                if qdata['sec_details'][idx]['sec_id'] not in test_sections:
                    del qdata['sec_details'][idx]
        test_json_data[test_id]['qdata'] = qdata
        if not book_extra_details.get('print_smart_answer_sheet'):
            test_json_data[test_id]['answer'] = escape.json_decode(test['answer'])
        if test_id in prev_year_l5_sec_q_id_and_l2_name_map:
            max_prev_year_l2_name_year_list = 3     # Max number of previous year data to be displayed.
            for sec_id in prev_year_l5_sec_q_id_and_l2_name_map[test_id]:
                for q_id in prev_year_l5_sec_q_id_and_l2_name_map[test_id][sec_id]:
                    prev_year_l5_sec_q_id_and_l2_name_map[test_id][sec_id][q_id] = sorted(list(prev_year_l5_sec_q_id_and_l2_name_map[test_id][sec_id][q_id]), key=lambda pyp_data: int(pyp_data[1]), reverse=True)[:max_prev_year_l2_name_year_list]  # Inverse sorting based on year and limiting result.
            test_json_data[test_id]['prev_year_data'] = prev_year_l5_sec_q_id_and_l2_name_map[test_id]
        test_json_data[test_id]['sol_passage'] = test['sol_passage'] if test['sol_passage'] else dict()

    if book_extra_details.get('print_smart_answer_sheet'):
        test_score_data, test_reports = await getTestScoreData(connection, test_ids)
        test_ids_to_create_random_insight = []
        for test_id in test_score_data:
            if test_score_data[test_id]['valid_attempted_test_count'] < 15:
                test_ids_to_create_random_insight.append(test_id)

        answer_data = await dumpTestInsightData(test_ids, test_ids_to_create_random_insight, test_reports, db_result_test_data)
        for test_id in test_json_data:
            test_json_data[test_id]['answer'] = answer_data[test_id]
    return test_json_data

async def getTestScoreData(connection, test_ids):
    test_score_data = dict()
    for test_id in test_ids:
        test_score_data[test_id] = {
            'valid_attempted_test_count': 0
        }

    q = '''
        SELECT test_id, report_insight
        FROM eg_1_user_report UR
        INNER JOIN eg_1_users AS EU ON EU.ID = UR.user_id
        WHERE UR.test_id = ANY($1::INT[]) AND EU.access_level = 9;
        '''
    reports = await connection.fetch(q, [test_ids])
    for row in reports:
        test_id = row['test_id']
        report_insight = escape.json_decode(row['report_insight'])
        total_questions, total_attempted = 0, 0
        for sec_data in report_insight.values():
            total_questions += sec_data.get('total_questions', 0)
            total_attempted += sec_data.get('correct', 0) + sec_data.get('wrong', 0)
        if total_attempted and total_attempted > total_questions / 2:
            test_score_data[test_id]['valid_attempted_test_count'] += 1

    return test_score_data, reports


async def dumpTestInsightData(test_ids, test_ids_to_create_random_insight, reports, db_result_test_data):
    overall_l5_insight = dict()
    answer_data = dict()

    for l5_data in db_result_test_data:
        answer_data[l5_data['id']] = escape.json_decode(l5_data['answer'])
        insight_ds, qdata, test_id = dict(), escape.json_decode(l5_data['qdata']), l5_data['id']
        for sec in qdata['sec_details']:
            lang_key = sorted(sec['sec_name'].keys(), key=lambda x: int(x))[0]
            insight_ds[sec['sec_id']] = {
                'sec_name': sec['sec_name'][lang_key],
                'sec_questions': dict()
            }
            for que in sec['sec_questions']:
                insight_ds[sec['sec_id']]['sec_questions'][que['qid']] = {
                    'q_string': que['que'][lang_key]['q_string'],
                    'marked_correct': 0,
                    'marked_wrong': 0,
                    'qd_id': que.get('qd_id', '0'),     # If question difficulty is not available then we treat that question as easy question
                    'neg_marks': que.get('neg_marks')
                }
        overall_l5_insight[l5_data['id']] = {
            'test_id': test_id,
            'insight_ds': insight_ds,
            'l5_attempted_count': 0,
        }

    test_ids_for_anaylitics = list(set(test_ids).difference(test_ids_to_create_random_insight))
    # Prepare analytics DS
    for rep in reports:
        l5_test_id = rep['test_id']
        if l5_test_id not in test_ids_for_anaylitics:
            continue
        # Read report data
        curr_l5_handle = overall_l5_insight[rep['test_id']]
        report_insight = escape.json_decode(rep['report_insight'])

        # Ignore the reports when no section question is attempted
        user_inputs = map(lambda x: len(x['user_input']) != 0, report_insight.values())
        if not any(user_inputs):
            continue

        # Get insight from report
        for sec_id, sec_ds in report_insight.items():
            for que_id, que_ds in sec_ds['user_input'].items():
                if que_ds[0] == 1:
                    key = 'marked_correct'
                else:
                    key = 'marked_wrong'
                if sec_id in curr_l5_handle['insight_ds'] and que_id in curr_l5_handle['insight_ds'][sec_id]['sec_questions']:
                    curr_l5_handle['insight_ds'][sec_id]['sec_questions'][que_id][key] += 1
        curr_l5_handle['l5_attempted_count'] += 1

    '''
    qd_id_and_percent_skipped_and_percent_correct_range_mapping contains the percent range for correct and skipped question to randomize the analytocal data.
    Here we mention the range according to the question difficulty.
    The mapping of question difficulty is as below:
        1. Easy   : 0
        2. Medium : 1
        3. Hard   : 2
    Notes:
        We defined the two types of range for skipped question. If question has negative marks then `neg_marks_available` key will be used,
        otherwise `neg_marks_unavailable` key will be used.
    '''
    qd_id_and_percent_skipped_and_percent_correct_range_mapping = {
        'correct': {                        # case correct submitted answer
            '0': (76, 90),                  # For easy level question
            '1': (40, 70),                  # For medium level question
            '2': (10, 33)                    # For hard level question
        },
        'skipped': {                        # case skipped question
            'neg_marks_unavailable' : {
                '0': (0, 0),                # For easy level question
                '1': (1, 2),                # For medium level question
                '2': (3, 5)                 # For hard level question
            }
        }
    }
    # Dump analytics
    for test_id in overall_l5_insight:
        l5_insight_data = overall_l5_insight[test_id]
        qno = 1
        for sec_id, sec_data in l5_insight_data['insight_ds'].items():
            for qid in sec_data['sec_questions']:
                que = sec_data['sec_questions'][qid]
                if test_id in test_ids_to_create_random_insight:
                    percent_correct_range = qd_id_and_percent_skipped_and_percent_correct_range_mapping['correct'][que['qd_id']]
                    percent_correct = round(uniform(*percent_correct_range), 2)
                    '''
                    If neg_marks is present in question skipped range is calculated by: (100 - max of percent_correct_range) ~ (100 - percent_correct)
                    else select from qd_id_and_percent_skipped_and_percent_correct_range_mapping
                    '''
                    if que['neg_marks']:
                        percent_skipped_range = (100 - percent_correct_range[1], 100 - percent_correct)
                    else:
                        percent_skipped_range = qd_id_and_percent_skipped_and_percent_correct_range_mapping['skipped']['neg_marks_unavailable'][que['qd_id']]
                    percent_skipped = round(uniform(*percent_skipped_range), 2)
                    percent_wrong = round(100 - percent_skipped - percent_correct, 2)
                else:
                    percent_correct = round(que['marked_correct'] / l5_insight_data['l5_attempted_count'] * 100, 2) if que['marked_correct'] > 0 else 0
                    percent_wrong = round(que['marked_wrong'] / l5_insight_data['l5_attempted_count'] * 100, 2) if que['marked_correct'] > 0 else 0
                    percent_skipped = round(100 - percent_correct - percent_wrong, 2)
                for lang in answer_data[test_id][sec_id][qid]:
                    # There is no need of long explanations in the book, instead of long explanations we are using short explanations, due to which we are updating the long explanations with short explanations and removing the index of short explanations.
                    if len(answer_data[test_id][sec_id][qid][lang])==3:
                        answer_data[test_id][sec_id][qid][lang][1] = answer_data[test_id][sec_id][qid][lang][2]["sh_exp"]
                        del answer_data[test_id][sec_id][qid][lang][2]
                    answer_data[test_id][sec_id][qid][lang].append([percent_correct, percent_skipped])
                qno += 1

    return answer_data
