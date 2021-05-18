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
                    ALTER COLUMN pid TYPE VARCHAR(255);
                '''
            await connection.execute(q)
            q = '''
                SELECT DISTINCT EGQTM.l5_id FROM eg_global_question_tag_mapping AS EGQTM
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = EGQTM.l5_id
                WHERE ETM.has_passage
                ORDER BY EGQTM.l5_id ASC;
                '''
            test_ids = await connection.fetch(q)

    print(">> Updating Passage ID in table")
    batch_size = 100
    for id_index in range(0, len(test_ids), batch_size):
        curr_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index : id_index + batch_size]]

        async with pool.acquire() as connection:
            q = "SELECT ID, qdata FROM eg_tests WHERE ID = ANY($1::INT[]);"
            test_data = await connection.fetch(q, curr_batch_test_ids)

        questions_data = list()
        for data in test_data:
            qdata = escape.json_decode(data['qdata'])
            for sec_node in qdata['sec_details']:
                sec_id = sec_node['sec_id']
                for que_node in sec_node['sec_questions']:
                    if 'pid' in que_node:
                        questions_data.append([data['id'], sec_id, que_node['qid'], que_node['pid']])        
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_global_question_tag_mapping
                    SET pid = $4
                    WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3;
                    '''
                await connection.executemany(q, questions_data)

    print(">>> Updated p_id")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
