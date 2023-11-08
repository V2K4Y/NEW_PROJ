import os, json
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


async def main():
    test_ids = [
        123065,123075,123066,123067,123068,123069,123070,123071,123072,123073,122753,123452,122754,122755,122757,122759,123448,123449,123450,123451,122763,123444,123447,122766,122767,122768,123439,123441,123442,123443,
        157928,157929,157930,157931,157932,157933,157934,157935,157936,157937,157943,157944,157945,157946,157947
    ]

    lang_id_new_option_mapping = {
        '1': ['More than one of the above', 'None of the above'],
        '2': ['उपर्युक्त में से एक से अधिक', 'उपर्युक्त में से कोई नहीं']
    }

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = 'SELECT ID, qdata, answer FROM eg_tests WHERE ID = ANY($1::INT[]) ORDER BY ID;'
        db_result_test_data = await connection.fetch(q, test_ids)
    
    test_data_for_backup = dict()
    for test_data in db_result_test_data:
        l5_id = test_data['id']
        qdata = escape.json_decode(test_data['qdata'])
        answer = escape.json_decode(test_data['answer'])
        test_data_for_backup[l5_id] = [test_data['qdata'], test_data['answer']]
        print('Adding option in l5_id', l5_id)
        for sec_node in qdata['sec_details']:
            sec_id = sec_node['sec_id']
            for que_node in sec_node['sec_questions']:
                if que_node['qtmpl'] != 1:
                    continue
                q_id = que_node['qid']
                for lang_key, que_data in que_node['que'].items():
                    correct_answer = answer[sec_id][q_id][lang_key][0]
                    if correct_answer[3] != 0:
                        que_data['q_option'].pop(2)
                        answer[sec_id][q_id][lang_key][0].pop(2)
                    else:
                        que_data['q_option'].pop(3)
                        answer[sec_id][q_id][lang_key][0].pop(3)

                    que_data['q_option'].extend(lang_id_new_option_mapping[lang_key])
                    answer[sec_id][q_id][lang_key][0].extend([0, 0])

        qdata_encoded = escape.json_encode(qdata)
        answer_encoded = escape.json_encode(answer)
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = 'UPDATE eg_tests SET qdata = $1, answer = $2 WHERE ID = $3;'
                db_result_test_data = await connection.execute(q, qdata_encoded, answer_encoded, l5_id)

    with open('test_data_for_backup.json', 'w', encoding='utf-8') as f:
        f.write(escape.json_encode(test_data_for_backup))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())