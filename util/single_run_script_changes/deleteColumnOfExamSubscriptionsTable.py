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
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_wl_clients = await connection.fetch(q)
        print('>> Aggregated data of wl_clients')

        async with connection.transaction():
            for wl_client in db_result_wl_clients:
                q = '''
                    ALTER TABLE eg_%s_exam_subscription 
                    DROP COLUMN not_show_exam_on_web;
                    '''  % wl_client['id']
                await connection.execute(q)
            print("--> Column not_show_exam_on_web has been deleted from exam subscription table Successfully.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())