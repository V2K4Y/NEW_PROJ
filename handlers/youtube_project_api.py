import random
from tornado.web import escape
from dateutil import tz
from datetime import datetime, timezone

from .base import BaseHandler
from .services import yt_qdata_interpreter, yt_utils


def getCleanDataWithDynamicSpacingValueChecks(question, answer, language_code, base_img_size, font_ds, normal_absolute_values, explanation_required_absolute_parameters):
    data_dict_ds = yt_qdata_interpreter.parseSanitizeQuestionAnswerData(question, answer, str(language_code))
    # Remove data_dict_ds which are not suitable for video page or not follow the option structure
    if not data_dict_ds:
        return None

    clean_data_dict_ds_array = []
    dynamic_spacing_values_ds = yt_utils.calculateDynamicSpacingValues(base_img_size, data_dict_ds, font_ds, normal_absolute_values, explanation_required_absolute_parameters, language_code)
    if dynamic_spacing_values_ds is None:
        return None
    elif len(data_dict_ds["options"]) > 4:
        return None
    else:
        data_dict_ds["dynamic_spacing_values_ds"] = dynamic_spacing_values_ds
        clean_data_dict_ds_array.append(data_dict_ds)
    return data_dict_ds


class General(BaseHandler):
    async def post(self):
        eg_hosttable_prefix = 1
        action = self.get_argument('action', None)

        if action == 'get_all_L0':
            async with self.settings['pool'].acquire() as connection:
                # Get channel ids
                q = '''
                    SELECT EE.ID, EE.exam_name
                    FROM eg_exams AS EE
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID=EE.ID
                    WHERE EE.level=0
                    ''' % eg_hosttable_prefix
                result = await connection.fetch(q)
            response_ds = dict(result)
            return self.write_api_response(response_ds)


        elif action == 'get_L1_from_L0':
            async with self.settings['pool'].acquire() as connection:
                request_body_json = escape.json_decode(self.request.body)
                l0_id = request_body_json.get('l0_id')
                # Get channel ids
                q = '''
                    SELECT L1.ID, L1.exam_name
                    FROM eg_exams AS L1
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    INNER JOIN eg_%s_exam_subscription AS EES on EES.ID=l1.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.ID
                    WHERE L1.level=1 AND L0.ID=$1
                    GROUP BY l1.ID;
                    ''' % eg_hosttable_prefix
                result = await connection.fetch(q, l0_id)
            response_ds = dict(result)
            return self.write_api_response(response_ds)


        elif action == 'get_L2s_from_L1':
            request_body_json = escape.json_decode(self.request.body)
            l1_id = request_body_json.get('l1_id')
            if not isinstance(l1_id, int):
                return self.write_api_response("", False, "Invalid 'l1_id'")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L2.ID AS l2_id, L2.exam_name AS l2_name
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID=L2.ID
                    WHERE L2.parent_id = $1 AND L2.level=2;
                    ''' % eg_hosttable_prefix
                result = await connection.fetch(q, l1_id)
            response_ds = list(map(lambda row: dict(row), result))
            return self.write_api_response(response_ds)


        elif action == 'get_used_l2_ids_of_curr_date':
            request_body_json = escape.json_decode(self.request.body)
            interval_hours = request_body_json.get('interval_hours')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT l2_id
                    FROM eg_yt_uploaded_videos_info
                    WHERE date_created >= NOW() - INTERVAL '%s HOURS'
                    ORDER BY date_created DESC;
                    ''' % interval_hours
                result = await connection.fetch(q)
            response_ds = list(map(lambda row: row['l2_id'], result))
            return self.write_api_response(response_ds)


        elif action == 'insert_used_question_data':
            request_body_json = escape.json_decode(self.request.body)
            l2_id = request_body_json.get('l2_id')
            used_questions = request_body_json.get('used_questions')
            no_of_dumped_videos = request_body_json.get('no_of_dumped_videos')
            # validate l2_id
            if not isinstance(l2_id, int):
                return self.write_api_response("", False, "Invalid 'l1_id'")
            # validate nuber of dumped videos
            if not isinstance(no_of_dumped_videos, int):
                return self.write_api_response("", False, "Invalid 'l1_id'")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Update eg_yt_used_quiz
                    q = '''
                        INSERT INTO eg_yt_used_quiz (l2_id, used_questions, last_quiz_release_date, no_of_dumped_videos) 
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (l2_id) DO UPDATE 
                        SET used_questions = excluded.used_questions, no_of_dumped_videos=excluded.no_of_dumped_videos, last_quiz_release_date=excluded.last_quiz_release_date;
                        '''
                    await connection.execute(q, l2_id, used_questions, datetime.utcnow().replace(tzinfo=timezone.utc).astimezone(tz.gettz('Asia/Kolkata')), no_of_dumped_videos)
            return self.write_api_response(1)


        elif action == 'get_videos_ids_and_l0_ids_of_given_date':
            request_body_json = escape.json_decode(self.request.body)
            # Get start_datetime in timestamp
            start_datetime = request_body_json.get('start_datetime')
            # Get end_datetime in timestamp
            end_datetime = request_body_json.get('end_datetime')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT video_id, l0_id
                    FROM eg_yt_uploaded_videos_info
                    WHERE $1 >= date_created AND date_created >= $2
                    ORDER BY date_created DESC;
                    '''
                result = await connection.fetch(q, datetime.fromtimestamp(start_datetime), datetime.fromtimestamp(end_datetime))
            response_ds = list(map(lambda row: {"video_id": row['video_id'], "l0_id": row['l0_id'] }, result))
            return self.write_api_response(response_ds)


        elif action == 'insert_uploaded_videos_info':
            request_body_json = escape.json_decode(self.request.body)
            l0_id = request_body_json.get('l0_id')
            l2_id = request_body_json.get('l2_id')
            video_id = request_body_json.get('video_id')
            yt_playlist_id = request_body_json.get('yt_playlist_id')
            video_title = request_body_json.get('video_title')
            # validate l2_id
            if not isinstance(l2_id, int):
                return self.write_api_response("", False, "Invalid 'l1_id'")

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Update eg_yt_used_quiz
                    q = '''
                        INSERT INTO eg_yt_uploaded_videos_info (l0_id, l2_id, video_id, yt_playlist_id, video_title) 
                        VALUES ($1, $2, $3, $4, $5)
                        '''
                    await connection.execute(q, l0_id, l2_id, video_id, yt_playlist_id, video_title)
            return self.write_api_response(1)


        elif action == 'update_yt_playlist_id':
            request_body_json = escape.json_decode(self.request.body)
            playlist_id = request_body_json.get('playlist_id')
            l2_id = request_body_json.get('l2_id')
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = 'UPDATE eg_yt_used_quiz SET yt_playlist_id=$1 WHERE l2_id=$2;'
                    await connection.execute(q, playlist_id, l2_id)
            return self.write_api_response(1)


        elif action == 'get_random_equal_L3_balanced_unused_questions_from_L2':
            request_body_json = escape.json_decode(self.request.body)
            l2_id = request_body_json.get('l2_id', None)
            questions_count_limit = request_body_json.get('questions_count_limit', None)
            base_img_size = request_body_json.get('base_img_size', None)
            font_name_normal = request_body_json.get('font_name_normal', None)
            font_size_normal = request_body_json.get('font_size_normal', None)
            font_size_explanation = request_body_json.get('font_size_explanation', None)
            normal_absolute_values = request_body_json.get('normal_absolute_values', None)
            explanation_required_absolute_parameters = request_body_json.get('explanation_required_absolute_parameters', None)
            language_code = request_body_json.get('language_code', None)

            # Key presence checks
            if any(map(lambda x: x is None, [
                l2_id, questions_count_limit, base_img_size, font_name_normal,
                font_size_normal, font_size_explanation, normal_absolute_values,
                explanation_required_absolute_parameters, font_size_explanation, language_code
                ])):
                return self.write_api_response("", False, "Some API keys are missing or are 'None'")

            # Datatype validations
            if not isinstance(questions_count_limit, int):
                return self.write_api_response("", False, "Inavlid 'questions_count_limit' value")
            if not isinstance(base_img_size, list) or not all(map(lambda x: isinstance(x, int), base_img_size)):
                return self.write_api_response("", False, "Inavlid 'base_img_size' value")
            if not isinstance(font_size_normal, int):
                return self.write_api_response("", False, "Inavlid 'font_size_normal' value")
            if not isinstance(font_size_explanation, int):
                return self.write_api_response("", False, "Inavlid 'font_size_explanation' value")
            if not isinstance(language_code, str):
                return self.write_api_response("", False, "Inavlid 'language_code'")
            if not isinstance(base_img_size, list) or len(base_img_size) != 2 or not all(map(lambda x: isinstance(x, int), base_img_size)):
                return self.write_api_response("", False, "Inavlid 'base_img_size' value")
            if not yt_utils.checkIfFontValid(font_name_normal):
                return self.write_api_response("", False, "Invalid 'font_name_normal'")

            # Validate keys in "normal_absolute_values"
            expected_keys = ['page_margin_percent_x', 'que_offset_percent_y', 'option_max_width_offset', 'question_ribbon_offset', 'clock_img_height', 'min_ans_padding_from_question', 'explanation_padding_from_answer']
            for key in expected_keys:
                if key not in normal_absolute_values:
                    return self.write_api_response("", False, "Missing '%s' in 'normal_absolute_values'" % key)
            # Validate keys in "explanation_required_absolute_paraters"
            expected_keys = ['box_internal_padding', 'explanation_label_text', 'explanation_down_padding']
            for key in expected_keys:
                if key not in explanation_required_absolute_parameters:
                    return self.write_api_response("", False, "Missing '%s' in 'explanation_required_absolute_parameters'" % key)

            # Initializations as needed
            font_ds = {
                'normal': yt_utils.loadFontObject(font_name_normal, font_size_normal),
                'explanation': yt_utils.loadFontObject(font_name_normal, font_size_explanation)
            }
            if int(language_code) == 2:
                font_ds = {
                'normal': {"font_file": font_name_normal, "font_size": font_size_normal},
                'explanation': {"font_file": font_name_normal, "font_size": font_size_explanation}
            }

            skip_current_l2 = False

            async with self.settings['pool'].acquire() as connection:
                # STEP 1: Get the question ids, which have been used to make previous quizes so that we can skip them during question qggregation
                q = '''
                    SELECT used_questions, yt_playlist_id, last_quiz_release_date, no_of_dumped_videos
                    FROM eg_yt_used_quiz WHERE l2_id = $1;
                    '''
                used_quiz_data = await connection.fetchrow(q, l2_id)
                l3_titles, used_l2_questions, playlist_id, last_release_date, no_of_dumped_videos = list(), dict(), None, None, 1
                if used_quiz_data:
                    if used_quiz_data['used_questions']:
                        used_l2_questions = escape.json_decode(used_quiz_data['used_questions'])
                    # Get playlist id of the l2_id if found
                    if used_quiz_data['yt_playlist_id']:
                        playlist_id = used_quiz_data['yt_playlist_id']
                    if used_quiz_data['no_of_dumped_videos']:
                        no_of_dumped_videos = used_quiz_data['no_of_dumped_videos'] + 1
                    # Get previous video release date generate previous video thumbnail
                    last_release_date = used_quiz_data['last_quiz_release_date'].astimezone(tz.gettz('Asia/Kolkata')).strftime("%d-%b-%Y")

                # STEP 2: Get all L5 ids in the given L2 that are having languages defined in "language_code"
                q = '''
                    SELECT L3.ID AS l3_id, ARRAY_AGG(L5.ID) AS l5_ids
                    FROM eg_sections AS L3
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L3.exam_id = $1 AND ETM.visibility = 9 AND ETM.origin_wl_id = $2 AND ETM.lang_supported LIKE $3
                    GROUP BY L3.ID;
                    ''' % eg_hosttable_prefix
                l3_l5_data = await connection.fetch(q, l2_id, eg_hosttable_prefix, '%%"{0}"%%'.format(language_code))
                if l3_l5_data:
                    new_quiz_questions, new_quiz_answers = list(), dict()
                    max_l5_limit = questions_count_limit                            # The number of L5s that need to be traversed to obtain "questions_count_limit"
                    current_trial_count, max_allowed_trials  = 0, 4                 # Trials help to prevent the infinite looping cases when a given L2 fails to fulfil the question requirements

                    # STEP 3: Calculate how many L5s are needed per L3
                    l5_limit_per_l3 = max(1, (max_l5_limit // len(l3_l5_data)))

                    while len(new_quiz_questions) < questions_count_limit and not skip_current_l2:
                        random_selected_l5_ids = []
                        # STEP 4: Selected random L5 Ids
                        for L3 in l3_l5_data:
                            # Resetting L5 limit according to L5 counts in current L3
                            random_l5_ids_of_l3 = random.sample(L3['l5_ids'], min(len(L3['l5_ids']), l5_limit_per_l3))
                            random_selected_l5_ids.extend(random_l5_ids_of_l3)

                        # STEP 5: Get L5 details of "random_selected_l5_ids"
                        q = '''
                            SELECT L5.ID, L5.qdata, L5.answer, L5.sect_data, L3.section_name
                            FROM eg_tests AS L5
                            INNER JOIN eg_test_meta AS LL5 ON LL5.ID=L5.ID
                            INNER JOIN eg_sections AS L4 ON L4.ID=L5.section_id
                            INNER JOIN eg_1_section_subscription AS LL4 ON LL4.ID=L4.ID
                            INNER JOIN eg_sections AS L3 ON L3.ID=L4.parent_id
                            WHERE L5.ID=ANY($1::INT[])
                            ORDER BY LL5.date_created DESC;
                            '''
                        random_selected_l5_ids_data = await connection.fetch(q, random_selected_l5_ids)

                        # STEP 6: Calculate the question limit per L5
                        question_limit_per_l5 = max(1, (questions_count_limit // len(random_selected_l5_ids_data)))

                        # STEP 7: Get question data from the aggregated L5s while skipping used questions and maintiaining "question_limit_per_l5" count
                        for l5_data in random_selected_l5_ids_data:
                            # Break this loop if we have already extracted questions equalling "questions_count_limit"
                            if len(new_quiz_questions) >= questions_count_limit:
                                break
                            # STEP 7.1: Randomly select 1 section in the given L5
                            l5_id = str(l5_data['id'])                                              # Converting to string as JSON conversion converts integer dictionary keys into string. So without this conversion, key presence check will not work.
                            sect_data = escape.json_decode(l5_data['sect_data'])                    # Decode the section meta for the current L5
                            random_single_section_id = random.sample(sect_data.keys(), 1)[0]        # Randomly select one section id from the selected test
                            random_single_section_data = sect_data[random_single_section_id]        # Get meta data of the selected section
                            # STEP 7.2: Aggregate questions from the current section of the L5 while skipping the old questions
                            if random_single_section_data['q_count'] > 0:
                                qdata = escape.json_decode(l5_data['qdata'])                        # Decode qdata
                                answer = escape.json_decode(l5_data['answer'])                      # Decode answer
                                sec_details = next(filter(lambda x: x['sec_id'] == random_single_section_id, qdata['sec_details']))
                                # Remove the questions form the selected section if those questions are already used to make quizes, do have iframe and qtmpl is not 1 or 3
                                if l5_id in used_l2_questions:
                                    # When the current L5 already used to make quizes
                                    unused_section_questions = list(filter(lambda x: x['qid'] not in used_l2_questions[l5_id] and not x.get('fid') and x.get('qtmpl') == 1, sec_details['sec_questions']))
                                else:
                                    # Add current l5_id into used_question
                                    used_l2_questions[l5_id] = []
                                    unused_section_questions = list(filter(lambda x: not x.get('fid') and x.get('qtmpl') == 1, sec_details['sec_questions']))
                                if len(unused_section_questions) >= question_limit_per_l5:
                                    selected_random_unused_questions = random.sample(unused_section_questions, question_limit_per_l5)   # Chose random questions from "unused_section_questions"
                                    for random_question in selected_random_unused_questions:
                                        # Break this loop if we have already extracted questions equalling "questions_count_limit"
                                        if len(new_quiz_questions) >= questions_count_limit:
                                            break
                                        data_dict_ds = getCleanDataWithDynamicSpacingValueChecks(random_question, answer[random_single_section_id][random_question['qid']], language_code, base_img_size, font_ds, normal_absolute_values, explanation_required_absolute_parameters)
                                        if data_dict_ds is None:
                                            continue
                                        # Calculating the order sign for shuffling
                                        random_question['order_sign'] = [len(new_quiz_questions), len(new_quiz_questions)]
                                        new_quiz_questions.append(data_dict_ds)
                                        if l5_data['section_name'] not in l3_titles:
                                            l3_titles.append(l5_data['section_name'])
                                        new_quiz_answers[random_question['qid']] = answer[random_single_section_id][random_question['qid']]
                                        used_l2_questions[l5_id].append(random_question['qid'])
                        # Trial count increment (this helps to prevent infinite looping cases)
                        current_trial_count += 1
                        # If the selected question count is less than questions_count_limit after using 4 trial for a spefic L2 then skip that L2
                        if current_trial_count > max_allowed_trials and len(new_quiz_questions) < questions_count_limit:
                            skip_current_l2 = True
                else:
                    # Skip the current L2 if there is no L5 available matched with current condition
                    skip_current_l2 = True
                # Get L0 and L1 id and name from l2 id
                q = '''
                    SELECT L0.ID AS l0_id, L0.exam_name AS l0_name, L1.ID AS l1_id, L1.exam_name AS l1_name, L2.exam_name as l2_name
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id=L0.id
                    INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.id
                    INNER JOIN eg_1_exam_subscription AS EES ON EES.id=L2.id
                    WHERE L2.level=2 and L2.id=$1
                    '''
                l0_l1_id_name = await connection.fetch(q, l2_id)
            if not skip_current_l2:
                response_ds = {
                    'quiz_data_dict_ds_array': new_quiz_questions,
                    'no_of_dumped_videos': no_of_dumped_videos,
                    'used_questions': used_l2_questions,
                    'yt_playlist_id': playlist_id,
                    'last_release_date': last_release_date,
                    'l3_titles': l3_titles,
                    'l0_id': l0_l1_id_name[0]['l0_id'],
                    'l1_id': l0_l1_id_name[0]['l1_id'],
                    'l0_name': l0_l1_id_name[0]['l0_name'],
                    'l1_name': l0_l1_id_name[0]['l1_name'],
                    'l2_name': l0_l1_id_name[0]['l2_name']
                }
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Skipped current L2 due to not enough data")
        else:
            return self.write_api_response("", False, "Invalid action parameter")