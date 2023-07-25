import os
import asyncio
import asyncpg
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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT DISTINCT l5_id
            FROM eg_global_question_tag_mapping
            ORDER BY l5_id;
            '''
        db_result_test_ids = await connection.fetch(q)

    batch_size = 50
    total_test_ids = len(db_result_test_ids)
    total_curr_batch_test_ids = 0
    all_deleted_eg_global_question_tag_mapping_structured_data = dict()
    for id_index in range(0, len(db_result_test_ids), batch_size):
        curr_batch_test_ids = [_['l5_id'] for _ in db_result_test_ids[id_index : id_index + batch_size]]
        total_curr_batch_test_ids += len(curr_batch_test_ids)
        print('Checking: %s/%s' % (total_curr_batch_test_ids, total_test_ids))
        async with pool.acquire() as connection:
            q = '''
                SELECT ID, l5_id, sec_id, q_id, lang_id, pid, order_sign_idx_0, que_topic_id, que_signature, difficulty_level, que_template, total_option, last_updated::TEXT
                FROM eg_global_question_tag_mapping
                WHERE l5_id = ANY($1::INT[])
                ORDER BY l5_id, sec_id ASC;
                '''
            db_result_eg_global_question_tag_mapping = await connection.fetch(q, curr_batch_test_ids)

        eg_global_question_tag_mapping_structured_data = dict()
        list_to_delete_the_record = []
        for row in db_result_eg_global_question_tag_mapping:
            if row['l5_id'] not in eg_global_question_tag_mapping_structured_data:
                eg_global_question_tag_mapping_structured_data[row['l5_id']] = dict()
            if row['sec_id'] not in eg_global_question_tag_mapping_structured_data[row['l5_id']]:
                eg_global_question_tag_mapping_structured_data[row['l5_id']][row['sec_id']] = dict()
            if row['q_id'] not in eg_global_question_tag_mapping_structured_data[row['l5_id']][row['sec_id']]:
                eg_global_question_tag_mapping_structured_data[row['l5_id']][row['sec_id']][row['q_id']] = dict()
            
            eg_global_question_tag_mapping_structured_data[row['l5_id']][row['sec_id']][row['q_id']][row['id']] = [
                row['lang_id'], row['pid'], row['order_sign_idx_0'], row['que_topic_id'], row['que_signature'], row['difficulty_level'], row['que_template'], row['total_option'], row['last_updated']
            ]

        async with pool.acquire() as connection:
            q = '''
                SELECT ID, qdata
                FROM eg_tests
                WHERE ID = ANY($1::INT[]);
                '''
            db_result_qdata = await connection.fetch(q, eg_global_question_tag_mapping_structured_data.keys())
        
        for row in db_result_qdata:
            qdata = escape.json_decode(row['qdata'])
            l5_id = row['id']
            for sec_details in qdata['sec_details']:
                if sec_details['sec_id'] in eg_global_question_tag_mapping_structured_data[l5_id]:
                    tagged_qids = list(eg_global_question_tag_mapping_structured_data[l5_id][sec_details['sec_id']].keys())
                    qdata_qids = [sec_questions['qid'] for sec_questions in sec_details['sec_questions']]
                    for tagged_qid in tagged_qids:
                        if tagged_qid in qdata_qids:
                            eg_global_question_tag_mapping_structured_data[l5_id][sec_details['sec_id']].pop(tagged_qid)

                    if not eg_global_question_tag_mapping_structured_data[l5_id][sec_details['sec_id']]:
                        eg_global_question_tag_mapping_structured_data[l5_id].pop(sec_details['sec_id'])
                        continue
                    for q_id in eg_global_question_tag_mapping_structured_data[l5_id][sec_details['sec_id']]:
                        for mapping_id in eg_global_question_tag_mapping_structured_data[l5_id][sec_details['sec_id']][q_id]:
                            list_to_delete_the_record.append(mapping_id)
            if not eg_global_question_tag_mapping_structured_data[l5_id]:
                eg_global_question_tag_mapping_structured_data.pop(l5_id)

        if list_to_delete_the_record:
            all_deleted_eg_global_question_tag_mapping_structured_data.update(eg_global_question_tag_mapping_structured_data)
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        DELETE FROM eg_global_question_tag_mapping WHERE ID = ANY($1::INT[]);
                        '''
                    await connection.execute(q, list_to_delete_the_record)

    with open('all_deleted_eg_global_question_tag_mapping_structured_data.json', 'w', encoding='utf-8') as f1:
        f1.write(escape.json_encode(all_deleted_eg_global_question_tag_mapping_structured_data))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
