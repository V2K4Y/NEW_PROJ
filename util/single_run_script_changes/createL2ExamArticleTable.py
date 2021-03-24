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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_l2_exam_article_data (
                    ID SERIAL NOT NULL,
                    l2_id INTEGER NOT NULL,
                    post_title VARCHAR(255) NOT NULL,
                    post_sidebar_title VARCHAR(255) NOT NULL,
                    post_body TEXT NOT NULL,
                    post_url_slug VARCHAR(255) UNIQUE NOT NULL,
                    last_update TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    visibility NUMERIC(1) NOT NULL,
                    popularity INTEGER NOT NULL,
                    meta_tags_data TEXT NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID),
                    UNIQUE(l2_id, post_title)
                );
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
