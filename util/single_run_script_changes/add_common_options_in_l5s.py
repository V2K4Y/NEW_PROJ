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
    test_ids = [55678,56345,56346,56378,56379,56380,56381,56382,56748,56749,56917,56920,56918,56919,56921,56923,56926,56927,56928,56929,123037,123038,123039,123040,123041,123042,123043,123044,123045,123047,122990,122993,122994,122995,122996,122997,122998,123000,123002,123003,55733,56350,56351,56349,56674,56675,56676,56677,56864,56865,56953,56954,56955,56956,56957,56963,56964,56965,56966,56967,57123,57124,57125,57126,57127,57154,57155,57156,57157,57158,123026,123027,123028,123029,123030,123031,123032,123033,123034,123035,122777,122778,122779,122782,122783,122784,122786,122787,123283,123284,122769,122770,122771,122772,122773,122774,122775,122776,123265,123266,119870,57277,57292,57323,57302,57324,57325,57326,57327,57328,56934,56969,56970,56971,56972,57217,57218,57219,57220,57222]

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
        test_data_for_backup[l5_id] = [qdata, answer]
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