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
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_1_payment_transactions
                    ADD COLUMN order_status_book BOOLEAN NOT NULL DEFAULT FALSE,
                    ADD COLUMN order_status_pi BOOLEAN NOT NULL DEFAULT FALSE,
                    ADD COLUMN order_processed_date_book TIMESTAMP WITH TIME ZONE,
                    ADD COLUMN order_processed_date_pi TIMESTAMP WITH TIME ZONE;
                '''
            await connection.execute(q)
    print("Columns addded for order_status_book, order_status_pi, order_processed_date_book and order_processed_date_pi!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
