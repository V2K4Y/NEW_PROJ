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
    l3_tags = [['Mock Test'], ['Sectional Test'], ['Topic-Wise Test'], ['Previous Year Paper'], ['Current Affairs'], ['Practice Test']]

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Insert L3 tags into eg_l3_tags Table
            q = '''
                INSERT INTO eg_l3_tags(tag_name)
                VALUES($1) ON CONFLICT (tag_name) DO NOTHING;
                '''
            await connection.executemany(q, l3_tags)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
