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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Create table for eg_l1_user_mapping
            q = '''
                CREATE TABLE eg_whitelabel_client_user_global_ranking (
                    user_id INTEGER NOT NULL,
                    test_id INTEGER NOT NULL,
                    user_name VARCHAR(255) NOT NULL,
                    report_id INTEGER NOT NULL,
                    marks_scored NUMERIC(5, 2) NOT NULL,
                    time_taken NUMERIC(5) NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    date_submitted TIMESTAMP WITH TIME ZONE NOT NULL,
                    PRIMARY KEY(user_id, test_id, origin_wl_id),
                    FOREIGN KEY (test_id) REFERENCES eg_tests(ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
