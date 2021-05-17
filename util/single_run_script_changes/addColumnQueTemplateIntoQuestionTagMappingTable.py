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
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_global_question_tag_mapping
                    ADD COLUMN que_template INTEGER,
                    ADD COLUMN total_option INTEGER;
                '''
            await connection.execute(q)
            print(">> Added column que_template in eg_global_question_tag_mapping!")

            q = '''
                SELECT DISTINCT l5_id
                FROM eg_global_question_tag_mapping;
                '''
            test_ids = await connection.fetch(q)

    print(">> Inserting data into que_template and total_option")
    batch_size = 100
    for id_index in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index : id_index + batch_size]]

        async with pool.acquire() as connection:
            q = '''
                SELECT ID, qdata, answer
                FROM eg_tests
                WHERE ID = ANY($1::INT[]);
                '''
            test_data = await connection.fetch(q, curr_batch_test_ids)

        questions_data = list()
        for data in test_data:
            l5_id = data['id']
            qdata = escape.json_decode(data['qdata'])
            answer = escape.json_decode(data['answer'])
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']
                for que_node in sec_node['sec_questions']:
                    q_id = que_node['qid']
                    que_template = que_node['qtmpl']
                    for lang_key, que_data in que_node['que'].items():
                        total_option = len(answer[sec_node['sec_id']][que_node['qid']][lang_key][0])
                        questions_data.append([l5_id, sec_id, q_id, int(lang_key), que_template, total_option])

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET que_template = $5, total_option = $6
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4;
                    '''
                await connection.executemany(q, questions_data)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_global_question_tag_mapping 
                    ALTER COLUMN que_template SET NOT NULL,
                    ALTER COLUMN total_option SET NOT NULL;
                '''
            await connection.execute(q)
    print(">>> Updated que_template and total_option")




if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())