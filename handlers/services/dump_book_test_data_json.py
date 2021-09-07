from tornado.web import escape


async def dumpTestJsonData(connection, test_ids):
    # Function is used to create the dump of test json data
    test_json_data = dict()
    for test_id in test_ids:
        q = '''
            SELECT ET.qdata, ET.answer, ET.sect_data, ETTTSPC.answer AS updated_answer_for_passage
            FROM eg_tests AS ET
            LEFT JOIN eg_temp_test_to_solve_passage_conflict AS ETTTSPC ON ETTTSPC.ID = ET.ID
            WHERE ET.ID = $1;
            '''
        eg_tests = await connection.fetch(q, test_id)

        for test in eg_tests:
            qdata = escape.json_decode(test['qdata'])
            sect_data = escape.json_decode(test['sect_data'])
            answer = test['updated_answer_for_passage'] if test['updated_answer_for_passage'] else test['answer']
            answer = escape.json_decode(answer)

            test_json_data[test_id] = dict()
            test_json_data[test_id]['qdata'] = qdata
            test_json_data[test_id]['answer'] = answer

            test_insight_data = await dumpTestInsightData(connection, [test_id])
            if test_id in test_insight_data:
                test_json_data[test_id]['test-insight'] = test_insight_data[test_id]
            test_score_data = await getTestScoreData(connection, test_id)

            total_marks = 0
            for sect_data_key in sect_data:
                section_details = sect_data[sect_data_key]
                total_marks += section_details['max_marks']
            test_score_data['total_marks'] = total_marks
            test_json_data[test_id]['test-score-data'] = test_score_data

    return test_json_data


async def getTestScoreData(connection, test_id):
    score_arr = []
    q = '''
        SELECT AVG(marks_scored) AS average_score, MAX(marks_scored) AS toppers_score
        FROM eg_1_ranker 
        WHERE test_id = $1 
        '''
    score_data = dict((await connection.fetch(q, test_id))[0])
    average_score = score_data['average_score']
    if average_score is None:
        average_score = 0
    toppers_score = score_data['toppers_score']
    if toppers_score is None:
        toppers_score = 0
    test_score_data = {
                        'average_score' : round(average_score),
                        'toppers_score' : round(toppers_score)
                        }
    return test_score_data


async def dumpTestInsightData(connection, test_ids):
    test_insight_data = dict()
    overall_l5_insight = dict()

    q = "SELECT ID, test_name, qdata FROM eg_tests WHERE ID = ANY($1::int[]) ORDER BY ID;"
    l5_data_array = await connection.fetch(q, test_ids)

    for l5_data in l5_data_array:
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
                    'marked_wrong': 0
                }
        overall_l5_insight[l5_data['id']] = {
            'test_id': test_id,
            'insight_ds': insight_ds,
            'l5_attempted_count': 0,
            'test_name': l5_data['test_name']
        }

    # Aggregate analytics from report
    q = '''
        SELECT test_id, report_insight 
        FROM eg_1_user_report UR 
        INNER JOIN eg_1_users AS EU ON EU.ID = UR.user_id 
        WHERE UR.test_id = ANY($1::int[]) AND EU.access_level = 9
        '''

    reports = await connection.fetch(q, test_ids)
    # Prepare analytics DS
    for rep in reports:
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

    # Dump analytics
    for test_id in overall_l5_insight:
        l5_insight_data = overall_l5_insight[test_id]
        if l5_insight_data['l5_attempted_count'] == 0:
            continue
        qno = 1
        final_data_arr = dict()
        for sec_id, sec_data in l5_insight_data['insight_ds'].items():
            for q_idx, que in enumerate(sec_data['sec_questions'].values()):
                percent_correct = round(que['marked_correct'] / l5_insight_data['l5_attempted_count'] * 100, 2)
                percent_wrong = round(que['marked_wrong'] / l5_insight_data['l5_attempted_count'] * 100, 2)
                percent_skipped = round(100 - percent_correct - percent_wrong, 2)
                final_data_arr[qno] = [percent_correct, percent_wrong, percent_skipped]
                qno += 1
        test_insight_data[test_id] = final_data_arr

    return test_insight_data
