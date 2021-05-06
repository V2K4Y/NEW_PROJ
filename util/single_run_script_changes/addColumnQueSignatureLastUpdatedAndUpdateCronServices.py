import os
import asyncio
import asyncpg
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_global_question_tag_mapping
                ADD COLUMN que_signature VARCHAR(255),
                ADD COLUMN last_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL;
                '''
            await connection.execute(q)
            print(">> Added column for que_signature and last_updated in eg_global_question_tag_mapping!")

            q = 'INSERT INTO eg_cron_services (script_name) VALUES ($1);'
            await connection.execute(q, 'autoUpdateColumnQueSignature.py')
            print(">> Script name inserted in eg_cron_services!")



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())