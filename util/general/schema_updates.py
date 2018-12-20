'''
This utility can be used to introduce schema changes across all the whitelabel client tables.
Any desirable change is defined in "change()", which is passed the client table prefix.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio
import json
from collections import OrderedDict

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


async def changes(connection, eg_hosttable_prefix):
    keys_to_add = ['payu_merchant_key', 'payu_salt']
    async with connection.transaction():
        q = "SELECT meta_key FROM eg_whitelabel_client_meta WHERE client_id=$1;"
        res = await connection.fetch(q, eg_hosttable_prefix)
        keys = {_['meta_key'] for _ in res}
        for key_of_choice in keys_to_add:
            if key_of_choice not in keys:
                print('  | Absent:', key_of_choice)
                q = "INSERT INTO eg_whitelabel_client_meta(client_id, meta_key, meta_value) VALUES($1, $2, '');"
                await connection.execute(q, eg_hosttable_prefix, key_of_choice)
            else:
                pass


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