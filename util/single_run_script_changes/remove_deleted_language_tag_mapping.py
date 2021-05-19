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
        q = "SELECT DISTINCT l5_id FROM eg_global_question_tag_mapping ORDER BY l5_id ASC;"
        test_ids = await connection.fetch(q)

    print(">> Updating data into que_template")
    batch_size = 100
    all_questions_data = list()
    for id_index in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index : id_index + batch_size]]

        async with pool.acquire() as connection:
            q = '''
                SELECT EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, ARRAY_AGG(EGQTM.lang_id) AS available_lang, ETM.lang_supported FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = EGQTM.l5_id
                WHERE EGQTM.l5_id = ANY($1::INT[])
                GROUP BY EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, ETM.lang_supported
                ORDER BY EGQTM.l5_id ASC;
                '''
            test_data = await connection.fetch(q, curr_batch_test_ids)

        questions_data = list()
        for data in test_data:
            l5_id = data['l5_id']
            sec_id = data['sec_id']
            q_id = data['q_id']

            available_lang_in_tagg_mapping = data['available_lang']
            lang_supported = escape.json_decode(data['lang_supported'])
            lang_supported = [int(_) for _ in lang_supported]
            
            for lang_code in available_lang_in_tagg_mapping:
                if lang_code not in lang_supported:
                    questions_data.append([l5_id, sec_id, q_id, lang_code])
        all_questions_data.extend(questions_data)

        if questions_data:
            async with pool.acquire() as connection:
                async with connection.transaction():
                    q = '''
                        DELETE FROM eg_global_question_tag_mapping
                        WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                        '''
                    await connection.executemany(q, questions_data)

    with open('all_questions_data.json', 'w', encoding='utf-8') as f1:
        f1.write(escape.json_encode(all_questions_data))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())