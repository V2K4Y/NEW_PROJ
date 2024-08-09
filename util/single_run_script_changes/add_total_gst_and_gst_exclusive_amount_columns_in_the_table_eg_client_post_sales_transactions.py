import os
import asyncpg
import asyncio
from dotenv import load_dotenv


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
            # Add columns "total_gst" and "gst_exclusive_amount" in the table "eg_client_post_sales_transactions"
            q = '''
                ALTER TABLE eg_client_post_sales_transactions
                ADD COLUMN total_gst NUMERIC(10, 2) NOT NULL DEFAULT 0,
                ADD COLUMN gst_exclusive_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
                '''
            await connection.execute(q)
            print('>>> Added "tatal_gst" and "gst_exclusive_amount" columns in the table "eg_client_post_sales_transactions" successfully')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
