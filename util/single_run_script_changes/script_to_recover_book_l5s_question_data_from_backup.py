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
BACKUP_PG_CONFIG['host'] = "db-20-2023-04-39-utc-05-30.c6xeo6e0wsc5.ap-south-1.rds.amazonaws.com"
BACKUP_PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (BACKUP_PG_CONFIG['user'], BACKUP_PG_CONFIG['pass'], BACKUP_PG_CONFIG['host'], BACKUP_PG_CONFIG['port'], BACKUP_PG_CONFIG['database'])

async def main():
    # DB 1
    backup_pool = await asyncpg.create_pool(BACKUP_PG_CONFIG['dsn'], min_size=1, max_size=1)
    # DB 2
    live_pool = await asyncpg.create_pool(LIVE_PG_CONFIG['dsn'], min_size=1, max_size=1)

    list_of_l5s_under_book_id = [30611,75698,75699,75700,31002,74465,75703,75704,75705,75702]

    backup_creation_date = '2023-09-20'
    # Get question's data that were changed from DB 2
    async with live_pool.acquire() as connection_to_live_db:
        q = '''
            SELECT ARRAY_AGG(ARRAY[l5_id::VARCHAR, sec_id, q_id, lang_id::VARCHAR, que_signature]) as question_paths
            FROM eg_global_question_tag_mapping
            WHERE que_signature IS NOT NULL AND l5_id = ANY($1::INT[]) AND last_updated > $2
            GROUP BY l5_id, que_signature
            HAVING COUNT(l5_id) > 1;
            '''
        db_result = await connection_to_live_db.fetch(q, list_of_l5s_under_book_id, datetime.strptime(backup_creation_date, "%Y-%m-%d"))

    old_db_l5_id_is_none = []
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

            pid_mismatch_count = 0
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
                        print('>> Found a question object in desired lang with above details')
                        # Go to live DB and make a replacement from backup data
                        live_target_qdata['sec_details'][cur_source_sec_details_index]['sec_questions'][cur_source_q_obj_index]['que'][cur_source_lang_id] = cur_source_q_string
                        live_target_answer[cur_source_sec_details['sec_id']][cur_source_q_obj['qid']][cur_source_lang_id] = backup_answer[cur_source_sec_details['sec_id']][cur_source_q_obj['qid']][cur_source_lang_id]
                        
                        if 'spid' in cur_source_q_obj:
                            live_target_sol_passage[cur_source_sec_details['sec_id']][cur_source_q_obj['spid']][cur_source_lang_id] = backup_sol_passage[cur_source_sec_details['sec_id']][cur_source_q_obj['spid']][cur_source_lang_id]
                        
                        cur_source_q_obj_pid = cur_source_q_obj.get('pid')
                        cur_target_q_obj_pid = live_target_qdata['sec_details'][cur_source_sec_details_index]['sec_questions'][cur_source_q_obj_index].get('pid')

                        if None not in (cur_source_q_obj_pid, cur_target_q_obj_pid) and cur_source_q_obj_pid == cur_target_q_obj_pid:
                            live_target_qdata['sec_details'][cur_source_sec_details_index]['passages'][cur_source_q_obj['pid']][cur_source_lang_id] = cur_source_sec_details['passages'][cur_source_q_obj['pid']][cur_source_lang_id]
                        else:
                            if (cur_source_q_obj_pid is None) ^ (cur_target_q_obj_pid is None):
                                pid_mismatch_count += 1

            if pid_mismatch_count:
                    print('>> PID mismatch found', pid_mismatch_count, 'number of times in', live_db_question_path[0], live_db_question_path[1], live_db_question_path[2], live_db_question_path[3])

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

    old_db_l5_id_is_none = set(old_db_l5_id_is_none)
    print("==>> There were %s tests whose data wasn't found in old DB. These are their tests IDs" % len(old_db_l5_id_is_none))
    print(old_db_l5_id_is_none)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())