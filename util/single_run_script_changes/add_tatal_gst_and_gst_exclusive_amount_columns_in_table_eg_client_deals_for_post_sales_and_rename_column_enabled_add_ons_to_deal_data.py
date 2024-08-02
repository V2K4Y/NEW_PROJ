import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add columns "total_gst" and "gst_exclusive_amount" in the table "eg_client_deals_for_post_sales"
            q = '''
                ALTER TABLE eg_client_deals_for_post_sales
                ADD COLUMN total_gst NUMERIC(10, 2) NOT NULL,
                ADD COLUMN gst_exclusive_amount NUMERIC(10, 2) NOT NULL;
                '''
            await connection.execute(q)
            print('>>> Added "tatal_gst" and "gst_exclusive_amount" columns in the table "eg_client_deals_for_post_sales" successfully')
            
            # Rename column "enabled_add_ons" to "deal_data" in the table "eg_client_deals_for_post_sales"
            q = '''
                ALTER TABLE eg_client_deals_for_post_sales
                RENAME COLUMN enabled_add_ons TO deal_data;
                '''
            await connection.execute(q)
            print('>>> Renamed column "enabled_add_ons" to "deal_data" in the table "eg_client_deals_for_post_sales" successfully')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())