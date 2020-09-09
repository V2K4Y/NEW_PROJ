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
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_current_affairs ALTER COLUMN title DROP NOT NULL;
                ALTER TABLE eg_current_affairs ALTER COLUMN content DROP NOT NULL;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_current_affairs RENAME COLUMN title TO title_1;
                ALTER TABLE eg_current_affairs RENAME COLUMN content TO content_1;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_current_affairs  
                ADD COLUMN title_2 TEXT,
                ADD COLUMN content_2 TEXT,
                ADD COLUMN target_date DATE UNIQUE;
                '''
            await connection.execute(q)



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())