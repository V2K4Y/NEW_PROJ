import csv
import os
from dotenv import load_dotenv
import asyncpg
import asyncio
from tornado.web import escape


dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT l5_id
            FROM eg_global_question_tag_mapping 
            ORDER BY l5_id;
            '''
        test_ids = await connection.fetch(q)

    batch_size, list_of_invalid_option_data_question = 10, []
    for id_index in range(0, len(test_ids), batch_size):
        current_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index: id_index + batch_size]]

        async with pool.acquire() as connection:
            q = '''
                SELECT l5_id, ARRAY_AGG(ARRAY[sec_id, q_id, lang_id::VARCHAR, total_option::VARCHAR]) AS question_location_and_total_option
                FROM eg_global_question_tag_mapping
                WHERE l5_id = ANY($1::INT[])
                GROUP BY l5_id;
                '''
            db_resutl_path_and_option_count_against_l5_id = await connection.fetch(q, current_batch_test_ids)

            if db_resutl_path_and_option_count_against_l5_id:
                curr_batch_question_path_and_option_count_against_l5_ids = {
                    _['l5_id']: _['question_location_and_total_option'] for _ in db_resutl_path_and_option_count_against_l5_id
                }

                q = '''
                    SELECT ID, qdata
                    FROM eg_tests
                    WHERE ID = ANY($1::INT[]);
                    '''
                test_data = await connection.fetch(q, current_batch_test_ids)

                for data in test_data:
                    l5_id = data['id']
                    if l5_id not in curr_batch_question_path_and_option_count_against_l5_ids.keys():
                        continue
                    qdata = escape.json_decode(data['qdata'])
                    for sec_node in qdata['sec_details']:
                        sec_id = sec_node['sec_id']
                        if sec_id not in [_[0] for _ in curr_batch_question_path_and_option_count_against_l5_ids[l5_id]]:
                            continue
                        for que_node in sec_node['sec_questions']:
                            q_id = que_node['qid']
                            for lang_key, que_data in que_node['que'].items():
                                try:
                                    for path_and_option_count in curr_batch_question_path_and_option_count_against_l5_ids[l5_id]:
                                        if not path_and_option_count[3]:
                                            # Some old tests have 'NULL' saved in DB
                                            continue
                                        if path_and_option_count[0] == sec_id and path_and_option_count[1] == q_id and path_and_option_count[2] == lang_key and int(path_and_option_count[3]) != len(que_data['q_option']):
                                            list_of_invalid_option_data_question.append((l5_id, sec_id, q_id, lang_key, len(que_data['q_option']), path_and_option_count[3]))
                                except KeyError:
                                    continue

        print('>>> Validating total_option count for Batch: %s / %s' % (id_index // batch_size + 1, len(test_ids) // batch_size + 1))
    with open("Questions_with_invalid_question_option_count_data.csv", 'w') as csv_file:
        csv_file_writer = csv.writer(csv_file, lineterminator='\n')
        csv_file_writer.writerow(('l5_id', 'sec_id', 'q_id', 'lang_id', 'total_option_count_in_qdata', 'total_option_count_in_mapping'))
        csv_file_writer.writerows(list_of_invalid_option_data_question)
    print('>>> Data Validated and result is in "Questions_with_invalid_question_option_count_data.csv"')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
