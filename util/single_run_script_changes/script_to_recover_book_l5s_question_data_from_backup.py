import os
import asyncpg
import asyncio
from datetime import datetime
from dotenv import load_dotenv
from tornado.web import escape


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


# Current DB config (DB 2)
LIVE_PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
LIVE_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (LIVE_PG_CONFIG['user'], LIVE_PG_CONFIG['pass'], LIVE_PG_CONFIG['host'], LIVE_PG_CONFIG['port'], LIVE_PG_CONFIG['database'])

# Backup DB config before data curruption (DB 1)
BACKUP_PG_CONFIG = {**LIVE_PG_CONFIG}
BACKUP_PG_CONFIG['host'] = "sep-20-2023-testseries.c6xeo6e0wsc5.ap-south-1.rds.amazonaws.com"
BACKUP_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (BACKUP_PG_CONFIG['user'], BACKUP_PG_CONFIG['pass'], BACKUP_PG_CONFIG['host'], BACKUP_PG_CONFIG['port'], BACKUP_PG_CONFIG['database'])

async def main():
    # DB 1
    backup_pool = await asyncpg.create_pool(BACKUP_PG_CONFIG['dsn'], min_size=1, max_size=1)
    # DB 2
    live_pool = await asyncpg.create_pool(LIVE_PG_CONFIG['dsn'], min_size=1, max_size=1)

    list_of_l5s_under_book_id = [92739, 92738, 92741, 97752, 97753, 97755, 97756, 97757, 97785, 97796, 98596, 154848, 154849, 96813, 96810]

    location_of_doubtful_questions = [
        (119565, '8b8c1229d1b94f13aeeea95000c79feb', '27a6ebcab436463ca40b3120b2147ae4'),
        (75486,  '7304bed46f684f309894aa022cb03b26', '5aadb8805ef447978906a84883c7018a'),
        (83840,  '81786f903b304ca3be821b92c09a40f9', '9b36c085853443e3bc7747427635516e'),
        (104184, '49d8f5be4cb94a1597f54ec9b851c7ae', '3ed4c3583fa6468e9c7d8042bc61fdb5'),
        (154848, '00be7a16422d41a988a73c21c523411e', 'a85dc336f9974b6fa1ecadb09032479f'),
        (154849, '09025c35a2bf4093bcf01a19f6946c2d', '08e1deb3b68342fab77b1b62124f4742'),
        (154849, '09025c35a2bf4093bcf01a19f6946c2d', '7c234b5d2f7f4cd086bca2d1732911be'),
        (154848, '00be7a16422d41a988a73c21c523411e', 'dc431c361490437f9543416d727888f8'),
        (154848, '00be7a16422d41a988a73c21c523411e', '0301669fbd594546b77aa7474cf4fbdb'),
        (154849, '09025c35a2bf4093bcf01a19f6946c2d', 'cd8d652a4d7d4446b4a22aa01b439195'),
        (154849, '09025c35a2bf4093bcf01a19f6946c2d', '3d157a1d80f14fc4a4778fca855d2e44'),
        (96813,  '3b776f00f1d84b85bd456adc98ab6539', '6272ad8d69e34d208b1cfb770ea7e1ff'),
        (78760,  '8ad3f3b3b4f0491ba14479c95cd94362', '7978639be09d4643ba9cd3ba6ea1f2b8'),
        (78760,  '8ad3f3b3b4f0491ba14479c95cd94362', 'b33cd36badfc4f11a13f684f94931ed0'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', '11108b91cbfd4079b45117df847ca715'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', '1f769183073a4a769b17c625a7c27340'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', '7712022ee39d4284844225d0cf12806e'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', 'e22e4f1acae944b989f46521ac851001'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', 'fd783746ff7d4d039a14cb9fe1a23f57'),
        (78758,  '90e9d9d0614c4ba79eff1886baab19ef', '1875f01e45104ecab303e73a3b7b112d'),
        (78759,  '05c8c418931c425894d37fb232ac7475', '9a20071984714743914ab9f5c19b4515'),
        (78759,  '05c8c418931c425894d37fb232ac7475', '32ca5c87555e4865b287af1bee8e04f9'),
        (78759,  '05c8c418931c425894d37fb232ac7475', 'd5d85efce06e4f648f621c8ff0f0773b'),
        (78759,  '05c8c418931c425894d37fb232ac7475', '11c06681068b416aa18c68503d7298b4'),
        (78759,  '05c8c418931c425894d37fb232ac7475', '24a437724bc347aaa108e5af72b2a421'),
        (78760,  '8ad3f3b3b4f0491ba14479c95cd94362', '54845647cf0b4310928ac32101fb5e37'),
        (78760,  '8ad3f3b3b4f0491ba14479c95cd94362', '333deb0b236544149a58633ecf01d680')
    ]

    work_from_source_questions = False   # Flag indicating that duplicate questions are to be recovered instead of all questions from tests
    backup_creation_date, db_result = '2023-09-20', []
    backup_creation_datetime_object = datetime.strptime(backup_creation_date, "%Y-%m-%d")
    # Get question's data that were changed from DB 2
    if work_from_source_questions:
        list_of_q_signs = []
        async with live_pool.acquire() as connection_to_live_db:
            for question_location in location_of_doubtful_questions:
                q = '''
                    SELECT ARRAY_AGG(que_signature)
                    FROM eg_global_question_tag_mapping
                    WHERE que_signature IS NOT NULL AND l5_id = $1 AND sec_id = $2 AND q_id = $3;
                    '''
                q_signs = await connection_to_live_db.fetchval(q, question_location[0], question_location[1], question_location[2])
                if q_signs:
                    list_of_q_signs.extend(q_signs)

        async with live_pool.acquire() as connection_to_live_db:
            q = '''
                SELECT ARRAY_AGG(ARRAY[l5_id::VARCHAR, sec_id, q_id, lang_id::VARCHAR, que_signature]) as question_paths
                FROM eg_global_question_tag_mapping
                WHERE que_signature = ANY($1::TEXT[]) AND last_updated > $2
                GROUP BY l5_id, que_signature;
                '''
            db_result = await connection_to_live_db.fetch(q, list_of_q_signs, backup_creation_datetime_object)
    else:
        async with live_pool.acquire() as connection_to_live_db:
            q = '''
                SELECT ARRAY_AGG(ARRAY[l5_id::VARCHAR, sec_id, q_id, lang_id::VARCHAR, que_signature]) as question_paths
                FROM eg_global_question_tag_mapping
                WHERE que_signature IS NOT NULL AND l5_id = ANY($1::INT[]) AND last_updated > $2
                GROUP BY l5_id, que_signature
                HAVING COUNT(l5_id) > 1;
                '''
            db_result = await connection_to_live_db.fetch(q, list_of_l5s_under_book_id, backup_creation_datetime_object)

    # Empty the tests affected file
    with open('Affected_tests_list.txt', 'w') as file:
        file.write('')

    old_db_l5_id_is_none = []
    pid_mismatch_count = 0
    for db_result_path_to_get_to_qdata in db_result:
        # l5 remains same within a row
        for live_db_question_path in db_result_path_to_get_to_qdata['question_paths']:
            print('--> live_db_question_path:', live_db_question_path)
            # Get old data from DB 1
            async with backup_pool.acquire() as connection_to_backup_db:
                q = '''
                    SELECT qdata, answer, sol_passage
                    FROM eg_tests
                    WHERE ID = $1;
                    '''
                db_result_backup_l5_data = await connection_to_backup_db.fetchrow(q, int(live_db_question_path[0]))

            if db_result_backup_l5_data is None:
                old_db_l5_id_is_none.append(int(live_db_question_path[0]))
                continue

            if None in (db_result_backup_l5_data, db_result_backup_l5_data['qdata'], db_result_backup_l5_data['answer']):
                old_db_l5_id_is_none.append(int(live_db_question_path[0]))
                continue
            
            backup_qdata = escape.json_decode(db_result_backup_l5_data['qdata'])
            backup_answer = escape.json_decode(db_result_backup_l5_data['answer'])
            backup_sol_passage = escape.json_decode(db_result_backup_l5_data['sol_passage']) if db_result_backup_l5_data['sol_passage'] else dict()

            # Get live data from DB 2
            async with live_pool.acquire() as connection_to_live_db:
                q = '''
                    SELECT qdata, answer, sol_passage
                    FROM eg_tests
                    WHERE ID = $1;
                    '''
                cur_target_live_l5_data = await connection_to_live_db.fetchrow(q, int(live_db_question_path[0]))

            if None in (cur_target_live_l5_data, cur_target_live_l5_data['qdata'], cur_target_live_l5_data['answer']):
                continue

            live_target_qdata = escape.json_decode(cur_target_live_l5_data['qdata'])
            live_target_answer = escape.json_decode(cur_target_live_l5_data['answer'])
            live_target_sol_passage = escape.json_decode(cur_target_live_l5_data['sol_passage']) if cur_target_live_l5_data['sol_passage'] else dict()

            for cur_source_sec_details_index, cur_source_sec_details in enumerate(backup_qdata['sec_details']):
                if live_db_question_path[1] != cur_source_sec_details['sec_id']:
                    continue
                print('>> Found a section object with above details')
                for cur_source_q_obj_index, cur_source_q_obj in enumerate(cur_source_sec_details['sec_questions']):
                    if live_db_question_path[2] != cur_source_q_obj['qid']:
                        continue
                    print('>> Found a question object with above details')
                    for cur_source_lang_id, cur_source_q_string in cur_source_q_obj['que'].items():
                        if live_db_question_path[3] != cur_source_lang_id:
                            continue
                        
                        cur_source_q_obj_pid = cur_source_q_obj.get('pid')
                        cur_target_q_obj_pid = live_target_qdata['sec_details'][cur_source_sec_details_index]['sec_questions'][cur_source_q_obj_index].get('pid')

                        if None not in (cur_source_q_obj_pid, cur_target_q_obj_pid) and cur_source_q_obj_pid == cur_target_q_obj_pid:
                            live_target_qdata['sec_details'][cur_source_sec_details_index]['passages'][cur_source_q_obj['pid']][cur_source_lang_id] = cur_source_sec_details['passages'][cur_source_q_obj['pid']][cur_source_lang_id]
                        else:
                            if (cur_source_q_obj_pid is None) ^ (cur_target_q_obj_pid is None):
                                # Write the freshdesk links
                                with open('duplicates_with_different_passages.csv', 'a', encoding='utf-') as csv_file:
                                    csv_file.write('https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s&lang_id=%s\n' % (live_db_question_path[0], live_db_question_path[1], live_db_question_path[2], live_db_question_path[3]))
                                pid_mismatch_count += 1
                                continue
    
                        print('>> Found a question object in desired lang with above details')
                        # Go to live DB and make a replacement from backup data
                        live_target_qdata['sec_details'][cur_source_sec_details_index]['sec_questions'][cur_source_q_obj_index]['que'][cur_source_lang_id] = cur_source_q_string
                        live_target_answer[cur_source_sec_details['sec_id']][cur_source_q_obj['qid']][cur_source_lang_id] = backup_answer[cur_source_sec_details['sec_id']][cur_source_q_obj['qid']][cur_source_lang_id]
                        
                        if 'spid' in cur_source_q_obj:
                            live_target_sol_passage[cur_source_sec_details['sec_id']][cur_source_q_obj['spid']][cur_source_lang_id] = backup_sol_passage[cur_source_sec_details['sec_id']][cur_source_q_obj['spid']][cur_source_lang_id]

            # Update DB 2 (live) to have the restored data
            async with live_pool.acquire() as connection_to_live_db:
                async with connection_to_live_db.transaction():
                    q = '''
                        UPDATE eg_tests
                        SET qdata = $1, answer = $2, sol_passage = $3
                        WHERE ID = $4;
                        '''
                    await connection_to_live_db.execute(q, escape.json_encode(live_target_qdata), escape.json_encode(live_target_answer), escape.json_encode(live_target_sol_passage), int(live_db_question_path[0]))
                print('>> Restored question data from backup')

            # Append test ID to the tests affected file
            with open('Affected_tests_list.txt', 'a') as file:
                file.write(live_db_question_path[0] + ',')

    old_db_l5_id_is_none = set(old_db_l5_id_is_none)
    print("==>> There were %s tests whose data wasn't found in old DB. These are their tests IDs" % len(old_db_l5_id_is_none))
    print(old_db_l5_id_is_none)
    print('>> PID mismatch found', pid_mismatch_count, 'number of times')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())