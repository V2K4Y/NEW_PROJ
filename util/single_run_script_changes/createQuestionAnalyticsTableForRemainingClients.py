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
    
    batch_size = 100
    for wl_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[wl_idx : wl_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    # eg_question_input_analytics already exists in database for client id 1 & 2
                    if wlc['id'] in [1, 2]:
                        continue
                    print(">> Create local tables for: %s" % wlc['domain'])
                    
                    q = '''
                        CREATE TABLE eg_%s_question_input_analytics (
                            ID SERIAL NOT NULL,
                            user_id integer NOT NULL,
                            test_id integer NOT NULL,
                            editing boolean NOT NULL,
                            date_created timestamp with time zone DEFAULT timezone('UTC'::text, now()) NOT NULL,
                            q_id character varying(255),
                            sec_id character varying(255),
                            lang_code character varying(2),
                            PRIMARY KEY (ID),
                            FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
                            FOREIGN KEY (test_id) REFERENCES eg_tests(ID)
                        );
                        ''' % (wlc['id'], wlc['id'])
                    await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())