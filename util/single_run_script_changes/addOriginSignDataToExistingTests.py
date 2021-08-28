import os, sys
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_global_question_tag_mapping 
                DROP COLUMN order_sign_idx_1;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_global_question_tag_mapping 
                ADD COLUMN order_sign_idx_0 INTEGER;
                '''
            await connection.execute(q)
    while True:
        async with pool.acquire() as connection:
            q = '''
                SELECT DISTINCT l5_id
                FROM eg_global_question_tag_mapping
                WHERE order_sign_idx_0 IS NULL
                ORDER BY l5_id;
                '''
            test_ids = await connection.fetch(q)
        
        if not test_ids:
            break

        total_tests = len(test_ids)
        batch_size = 100
        total_fetched_test = 0
        for id_index in range(0, len(test_ids), batch_size):
            async with pool.acquire() as connection:
                curr_batch_test_ids = [_['l5_id'] for _ in test_ids[id_index : id_index + batch_size]]
                print('Fetching qdata!')
                q = '''
                    SELECT ID, qdata
                    FROM eg_tests
                    WHERE ID = ANY($1::INT[]);
                    '''
                test_data = await connection.fetch(q, curr_batch_test_ids)

            update_order_sign_idx_0_list = list()
            print('Checking qdata!')
            for data in test_data:
                l5_id = data['id']
                qdata = escape.json_decode(data['qdata'])
                for sec_node in qdata['sec_details']:
                    sec_id = sec_node['sec_id']
                    for que_node in sec_node['sec_questions']:
                        q_id = que_node['qid']
                        order_sign_idx_0 = que_node['order_sign'][0]
                        update_order_sign_idx_0_list.append([order_sign_idx_0, l5_id, sec_id, q_id])
            
            async with pool.acquire() as connection:
                async with connection.transaction():  
                    q = '''
                        UPDATE eg_global_question_tag_mapping
                        SET order_sign_idx_0 = $1
                        WHERE l5_id = $2 AND sec_id = $3 AND q_id = $4;
                        '''
                    await connection.executemany(q, update_order_sign_idx_0_list)
                total_fetched_test += len(curr_batch_test_ids)
                print("%s/%s Tests Updated" % (total_fetched_test, total_tests))
                    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_global_question_tag_mapping 
                ALTER COLUMN order_sign_idx_0 SET NOT NULL;
                '''
            await connection.execute(q)
            print('order_sign_idx_0 constraint changed to not null')
    print(">>> Updated order_sign_idx_0")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
