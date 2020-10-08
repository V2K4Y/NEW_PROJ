from os import getenv
from os.path import dirname, join, exists, basename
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_book_chapter_quality_check_tracking (
                    ID SERIAL NOT NULL,
                    chapter_id INTEGER NOT NULL,
                    qc_user_id INTEGER NOT NULL,
                    qc_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    passed_qc_review_fail_user_id INTEGER,
                    passed_qc_review_fail_date TIMESTAMP WITH TIME ZONE,
                    status BOOLEAN DEFAULT TRUE,
                    PRIMARY KEY(ID),
                    FOREIGN KEY (qc_user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (passed_qc_review_fail_user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (chapter_id) REFERENCES eg_book_data(ID),
                    UNIQUE (chapter_id, status)
                );
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())