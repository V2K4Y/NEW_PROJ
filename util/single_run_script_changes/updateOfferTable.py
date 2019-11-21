'''
Script to alter eg_offers table. offer_img_info column renamed to offer_info and new column to offer_type added.
'''
alter_eg_offers = '''
    ALTER TABLE "eg_%s_offers"
    ALTER "offer_img_info" TYPE text,
    ALTER "offer_img_info" DROP DEFAULT,
    ALTER "offer_img_info" SET NOT NULL,
    ADD "offer_type" smallint NULL;
    ALTER TABLE "eg_%s_offers" RENAME "offer_img_info" TO "offer_info";
    COMMENT ON COLUMN "eg_%s_offers"."offer_info" IS '';
    COMMENT ON TABLE "eg_%s_offers" IS ''; 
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
        q = "SELECT id, domain FROM eg_whitelabel_clients"
        clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    for client in clients:
        print(">> Started to update eg_offers table for: %s" % client['domain'])
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "ALTER TABLE eg_%s_offers RENAME offer_img_info TO offer_info;" % client['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_offers ADD offer_type NUMERIC(1);" % client['id']
                await connection.execute(q)
                q = "SELECT ID FROM eg_%s_offers;" % client['id']
                existing_offers = await connection.fetch(q)
                for offer in existing_offers:
                    q = "UPDATE eg_%s_offers SET offer_type=$1 WHERE ID=$2;" % client['id']
                    await connection.execute(q, 3, offer['id'])
                q = "ALTER TABLE eg_%s_offers ALTER COLUMN offer_type SET NOT NULL;" % client['id']
                await connection.execute(q)
        print(">> Updated eg_offers table for: %s" % client['domain'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())