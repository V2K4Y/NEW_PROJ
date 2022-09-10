from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    whitelabel_priviledge_client_id = 1

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, domain 
            FROM eg_whitelabel_clients 
            ORDER BY ID;
            '''
        db_result_wl_client = await connection.fetch(q)
        for client_row in db_result_wl_client:
            print("Updating data for client: ", client_row['domain'])
            batch_no = 1
            batch_size = 400
            offset = 0
            while True:
                q = '''
                    SELECT EU.id AS user_id, EU.user_name, ER.test_id, ER.marks_scored, ER.time_taken, ER.date_submitted, ER.report_id
                    FROM eg_%s_ranker AS ER 
                    INNER JOIN eg_%s_users AS EU ON EU.ID = ER.user_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ER.test_id
                    WHERE ETM.origin_wl_id = $1
                    LIMIT $2
                    OFFSET $3;
                    ''' % (client_row['id'], client_row['id'])
                db_result_wl_client_user_test = await connection.fetch(q, whitelabel_priviledge_client_id, batch_size, offset)
                if not db_result_wl_client_user_test:
                    break
                wl_client_user_test_data = [[row['user_id'], row['test_id'], row['user_name'], row['report_id'], row['marks_scored'], row['time_taken'], row['date_submitted'], client_row['id']] for row in db_result_wl_client_user_test] 
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_user_global_ranking 
                        (user_id, test_id, user_name, report_id, marks_scored, time_taken, date_submitted, origin_wl_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                        ON CONFLICT (user_id, test_id, origin_wl_id) 
                        DO NOTHING;
                        '''
                    await connection.executemany(q, wl_client_user_test_data)
                offset = batch_size * batch_no
                batch_no += 1

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())