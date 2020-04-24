from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    key_to_add = 'android_main_app_url'

    print('>>  Adding meta key android_main_app_url for All Clients ')
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;
                '''
            wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    res = [(_['id'], key_to_add, '') for _ in wl_clients]

    batch_size, N = 50, len(res)
    for st_idx in range(0, len(res), batch_size):
        curr_batch_wl_clients = res[st_idx : st_idx + batch_size]

        print('   | Progress: %s%%' % round((st_idx*100)/N, 2))
        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update cache for all the clients
                q = '''
                    INSERT INTO eg_whitelabel_client_meta(client_id, meta_key, meta_value) VALUES($1, $2, $3);
                    '''
                await connection.executemany(q, curr_batch_wl_clients)

    print('   | Progress: 100%\n')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())