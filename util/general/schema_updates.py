'''
This utility can be used to introduce schema changes across all the whitelabel client tables.
Any desirable change is defined in "change()", which is passed the client table prefix.
'''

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


async def changes(connection, client_id):
    '''
    1. Rename "description" -> "l0_description"
    2. Rename "price" -> "l0_price"
    3. Add column "l0_test_count"
    '''
    q = "ALTER TABLE eg_%s_exam_package_wl_client RENAME COLUMN %s TO %s;" % (client_id, "description", "l0_description")
    await connection.execute(q)
    q = "ALTER TABLE eg_%s_exam_package_wl_client RENAME COLUMN %s TO %s;" % (client_id, "price", "l0_price")
    await connection.execute(q)
    q = "ALTER TABLE eg_%s_exam_package_wl_client ADD COLUMN l0_test_count INTEGER NOT NULL DEFAULT 0;" % client_id
    await connection.execute(q)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                print('Updating for client:', wlc['domain'])
                await changes(connection, wlc['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())