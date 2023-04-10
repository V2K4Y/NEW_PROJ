import os
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime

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
        q = "UPDATE eg_all_imports SET import_status = $1, msg = $2 WHERE import_status = $3;"
        await connection.execute(q, 3,'-', 0)
    
    print("All Pending tasks moved to failed state")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())