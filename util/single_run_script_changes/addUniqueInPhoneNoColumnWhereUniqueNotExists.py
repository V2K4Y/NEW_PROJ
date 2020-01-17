from os import getenv
from os.path import dirname, join, exists, basename
from dotenv import load_dotenv
import asyncpg, asyncio, json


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


async def main(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    batch_size = 10
    for st_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[st_idx : st_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    print('>> Checking unique constraint for: %s' % wlc['domain'])
                    q = "SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS WHERE table_name='eg_%s_users' AND constraint_type='UNIQUE';" % wlc['id']
                    res = await connection.fetch(q)
                    # There should be 2 unique constraint in eg_users table
                    if len(res) != 2:
                        print('***** Unique constraint missing in: %s' % wlc['domain'])
                        if db_commit:
                            q = "ALTER TABLE eg_%s_users ADD CONSTRAINT eg_%s_users_user_phone_key UNIQUE (user_phone);" % (wlc['id'], wlc['id'])
                            await connection.execute(q)
                            print('>> Added unique constraint in: %s' % wlc['domain'])
                    print('>> Completed')



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))