import os, math
from dotenv import load_dotenv
import asyncpg, asyncio
import json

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
                ALTER TABLE eg_cron_services
                DROP COLUMN first_run_time,
                DROP COLUMN time_interval,
                DROP COLUMN last_executed;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_cron_services
                RENAME COLUMN script TO script_name;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_cron_services_log
                DROP COLUMN cron_status;
                '''
            await connection.execute(q)

            # Insert new cron service
            q = 'INSERT INTO eg_cron_services (script_name) VALUES ($1);'
            await connection.execute(q, 'autoUpdateAllQcCompletedInEgTestMetaTable.py')
    print(">> eg_cron_services_log Table Altered!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())