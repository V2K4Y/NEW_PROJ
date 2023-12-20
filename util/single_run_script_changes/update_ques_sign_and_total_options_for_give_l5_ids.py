import os, sys
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

sys.path.append("../../handlers/services")    # path is added to import the function from file which is in different folder.
from detect_duplictes import getHashedString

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    test_ids = [92739, 92738, 92741, 97752, 97753, 97755, 97756, 97757, 97785, 97796, 98596, 154848, 154849, 96813, 96810]

    batch_size = 10
    for id_index in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [l5_id for l5_id in test_ids[id_index : id_index + batch_size]]
        async with pool.acquire() as connection:
            q = '''
                SELECT id, qdata, answer
                FROM eg_tests
                WHERE id = ANY($1::INT[]);
                '''
            db_result_test_data = await connection.fetch(q, curr_batch_test_ids)

        hashed_questions_data = list()
        for data in db_result_test_data:
            l5_id = data['id']
            qdata = escape.json_decode(data['qdata'])
            answer = escape.json_decode(data['answer'])
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']
                for que_node in sec_node['sec_questions']:
                    q_id = que_node['qid']
                    for lang_key, que_data in que_node['que'].items():
                        try:
                            que_hash = getHashedString(que_node, answer, que_data, lang_key, sec_node)
                            hashed_questions_data.append([l5_id, sec_id, q_id, int(lang_key), que_hash, len(que_data['q_option'])])
                        except KeyError:
                            continue

        print('>>> Updating que_signature and total options for Batch: %s / %s' % (id_index // batch_size + 1, len(test_ids) // batch_size + 1))

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET que_signature = $5, total_option = $6
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                    '''
                await connection.executemany(q, hashed_questions_data)
    print(">>> Updated que_signature and total options")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())