import os
from dotenv import load_dotenv
import asyncpg, asyncio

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')
    
    batch_size = 1000
    for wl_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[wl_idx : wl_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    print(">> Create QP table for: %s" % wlc['domain'])
                    q = '''
                        CREATE TABLE eg_%s_question_question_pass_tracking (
                            ID SERIAL NOT NULL,
                            test_id INTEGER NOT NULL,
                            sec_id VARCHAR(255) NOT NULL,
                            q_id VARCHAR(255) NOT NULL,
                            lang_code VARCHAR(2) NOT NULL,
                            qp_user_id INTEGER NOT NULL,
                            qp_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                            qp_review_fail_user_id INTEGER,
                            qp_review_fail_date TIMESTAMP WITH TIME ZONE,
                            qp_review_fail_comment TEXT,
                            qp_review_fail_screenshots TEXT,
                            status BOOLEAN DEFAULT TRUE,
                            PRIMARY KEY(ID),
                            FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
                            FOREIGN KEY (qp_user_id) REFERENCES eg_%s_users(ID),
                            FOREIGN KEY (qp_review_fail_user_id) REFERENCES eg_%s_users(ID),
                            UNIQUE (test_id, sec_id, q_id, lang_code, status)
                        );
                        ''' % (wlc['id'], wlc['id'],  wlc['id'])
                    await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
