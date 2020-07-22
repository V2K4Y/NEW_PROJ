import os, json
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
        async with connection.transaction():
            q = '''
                   CREATE TABLE eg_tracking_testseries_book_project_activities (
                    ID SERIAL NOT NULL,
                    book_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    activity_type NUMERIC(1) NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID)
                );'''

            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())