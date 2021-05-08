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
        # Get all clients id
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
        async with connection.transaction():
            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_question_question_pass_tracking
                    ADD COLUMN force_recheck BOOLEAN DEFAULT NULL;
                    ''' % wlc['id']
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_question_quality_check_tracking
                    ADD COLUMN force_recheck BOOLEAN DEFAULT NULL;
                    ''' % wlc['id']
                await connection.execute(q)
                print('Column added for ', wlc['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
