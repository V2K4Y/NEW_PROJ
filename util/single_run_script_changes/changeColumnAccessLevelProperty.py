from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = "SELECT id FROM eg_whitelabel_clients;"
        db_result_origin_wl_id = await connection.fetch(q)
        async with connection.transaction():
            for client_id in db_result_origin_wl_id :
                q = '''
                    ALTER TABLE eg_%s_users ALTER COLUMN access_level TYPE NUMERIC(2);
                    ALTER TABLE eg_%s_login_session ALTER COLUMN access_level TYPE NUMERIC(2);
                    ''' % (client_id['id'], client_id['id'])
                await connection.execute(q)

    print('Successfully Updated!')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
