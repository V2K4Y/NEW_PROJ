import os, json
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
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)

    async with pool.acquire() as connection:
        async with connection.transaction():
            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_question_quality_check_tracking
                    ADD COLUMN qc_proof_reading_user_id INTEGER,
                    ADD COLUMN qc_proof_reading_date TIMESTAMP WITH TIME ZONE,
                    ADD FOREIGN KEY (qc_proof_reading_user_id) REFERENCES eg_%s_users(ID);
                ''' % (wlc['id'], wlc['id']) 
                await connection.execute(q)
                print(">> Table altered for: %s" % wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())