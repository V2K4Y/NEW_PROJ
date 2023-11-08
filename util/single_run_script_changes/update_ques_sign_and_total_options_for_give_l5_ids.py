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

    test_ids = [
        57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,55678,56345,56346,56378,56379,56380,56381,56382,56748,56749,56917,56920,56918,56919,56921,56923,56926,56927,56928,56929,55733,56350,56351,56349,56674,56675,56676,56677,56864,56865,56953,56954,56955,56956,56957,56963,56964,56965,56966,56967,         # revert data
        123065,123075,123066,123067,123068,123069,123070,123071,123072,123073,122753,123452,122754,122755,122757,122759,123448,123449,123450,123451,122763,123444,123447,122766,122767,122768,123439,123441,123442,123443,157928,157929,157930,157931,157932,157933,157934,157935,157936,157937,157943,157944,157945,157946,157947    # Adding common option
    ]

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