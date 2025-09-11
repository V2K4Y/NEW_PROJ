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
    """
    update base price for all l2 packages
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_exam_packages
                SET price = CASE validity
                            WHEN 30  THEN 49
                            WHEN 90  THEN 99
                            WHEN 180 THEN 199
                            WHEN 365 THEN 299
                            END
                WHERE pack_type = 'PT_4' AND validity IN (30, 90, 180, 365);
                '''
            await connection.execute(q)
            
    print('Base price is updated')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())