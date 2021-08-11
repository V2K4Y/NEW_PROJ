import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def getTestDataByID(pool, l5_id):
    async with pool.acquire() as connection:
        q = "SELECT qdata FROM eg_tests WHERE ID = $1;"
        qdata = await connection.fetchval(q, l5_id)
    qdata = escape.json_decode(qdata)
    test_question_id_list = dict()
    for sec_node in qdata['sec_details']:
        if sec_node['sec_id'] not in test_question_id_list:
            test_question_id_list[sec_node['sec_id']] = list()
        for que_node in sec_node['sec_questions']:
            test_question_id_list[sec_node['sec_id']].append(que_node['qid'])
    return test_question_id_list


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_test_meta ORDER BY ID;"
        db_result_all_test_ids = await connection.fetch(q)
    all_test_ids = [_['id'] for _ in db_result_all_test_ids]
    total_tests = len(all_test_ids)
    
    batch_size = 200
    total_fetched_test = 0
    for batch_index in range(0, len(all_test_ids), batch_size):
        batch_test_ids = all_test_ids[batch_index: batch_index + batch_size]

        async with pool.acquire() as connection:
            q = "SELECT test_id, sec_id, ARRAY_AGG(q_id) as q_id FROM eg_1_question_quality_check_tracking WHERE test_id = ANY($1::INT[]) GROUP BY test_id, sec_id ORDER BY test_id, sec_id;"
            db_result_qc_test_data = await connection.fetch(q, batch_test_ids)

        current_id = 0
        test_sec_id_q_id_list_for_qc = dict()
        l5_id_sec_id_qid_list_for_qc = list()
        for test_details in db_result_qc_test_data:
            mapping_l5_id = test_details['test_id']
            mapping_sec_id = test_details['sec_id']
            mapping_q_id_list = test_details['q_id']

            if current_id != test_details['test_id']:
                test_sec_id_q_id_list_for_qc = await getTestDataByID(pool, mapping_l5_id)
                current_id = test_details['test_id']

            test_q_id_list = test_sec_id_q_id_list_for_qc[mapping_sec_id]
            qids_to_remove_list = list(set(mapping_q_id_list).difference(test_q_id_list))
            temp_l5_id_sec_id_qid_list_for_qc = [
                [mapping_l5_id, mapping_sec_id, mapping_q_id] for mapping_q_id in qids_to_remove_list
            ]
            l5_id_sec_id_qid_list_for_qc.extend(temp_l5_id_sec_id_qid_list_for_qc)

        
        if len(l5_id_sec_id_qid_list_for_qc):
            print(">>>> Deleting Rows!!!")
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = "DELETE FROM eg_1_question_question_pass_tracking WHERE test_id = $1 AND sec_id = $2 AND q_id = $3;" 
                    await connection.executemany(q, l5_id_sec_id_qid_list_for_qc)
                    
                    q = "DELETE FROM eg_1_question_quality_check_tracking WHERE test_id = $1 AND sec_id = $2 AND q_id = $3;" 
                    await connection.executemany(q, l5_id_sec_id_qid_list_for_qc)

        total_fetched_test += len(batch_test_ids)
        print("%s/%s Tests Checked" % (total_fetched_test, total_tests))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
