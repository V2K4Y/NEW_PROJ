'''
Script to alter eg_offers table. This change was proposed after new offer types were addded.,
and the chganges required schema updated like column renaming "offer_img_info" into "offer_info", etc.
'''

import os, re
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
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
        q = "SELECT id, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated wl_client IDs')

    for wlc in wl_clients:
        print(">> Started to update eg_offers table for: %s" % wlc['domain'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "ALTER TABLE eg_%s_offers RENAME offer_img_info TO offer_info;" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_offers ADD COLUMN offer_type NUMERIC(1);" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_offers ADD COLUMN package_id INTEGER REFERENCES eg_%s_exam_package_wl_client(ID);" % (wlc['id'], wlc['id'])
                await connection.execute(q)
                q = "SELECT ID FROM eg_%s_offers;" % wlc['id']
                existing_offers = await connection.fetch(q)
                for offer in existing_offers:
                    q = "UPDATE eg_%s_offers SET offer_type=$1 WHERE ID=$2;" % wlc['id']
                    await connection.execute(q, 3, offer['id'])
                q = "ALTER TABLE eg_%s_offers ALTER COLUMN offer_type SET NOT NULL;" % wlc['id']
                await connection.execute(q)
        print(">> Updated eg_offers table for: %s" % wlc['domain'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())