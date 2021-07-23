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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_l2_exam_article_data
                    ADD COLUMN seo_post_title VARCHAR(255);
                '''
            await connection.execute(q)

            q = "UPDATE eg_l2_exam_article_data SET seo_post_title = post_title;"
            await connection.execute(q)

            q = '''
                ALTER TABLE eg_l2_exam_article_data
                    ALTER COLUMN seo_post_title SET NOT NULL;
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())