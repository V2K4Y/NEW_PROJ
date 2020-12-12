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
    Add last_date_marks_updated column in eg_test_meta db table
    AND Insert autoUpdateSectData.py in eg_cron_services
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_test_meta
                ADD COLUMN last_date_marks_updated TIMESTAMP WITH TIME ZONE;
                '''
            await connection.execute(q)
            print(">> Added column for last_date_marks_updated in eg_test_meta")

            # Insert new cron service
            q = "INSERT INTO eg_cron_services (script_name) VALUES ($1);"
            await connection.execute(q, 'autoUpdateSectData.py')
            print(">> autoUpdateSectData script added to eg_cron_services Table!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())