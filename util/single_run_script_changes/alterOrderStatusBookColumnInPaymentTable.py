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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Remove "NOT NULL" and "DEFAULT" constraint on column "order_status_book" and typecast to to INTEGER making the "TRUE" cases to 5, and "FALSE" as NULL
            q = '''
                ALTER TABLE eg_1_payment_transactions
                    ALTER COLUMN order_status_book DROP NOT NULL,
                    ALTER COLUMN order_status_book DROP DEFAULT;
                '''
            await connection.execute(q)
            q = '''
                ALTER TABLE eg_1_payment_transactions
                    ALTER COLUMN order_status_book TYPE INTEGER USING CASE WHEN order_status_book = TRUE THEN 5 ELSE NULL END;
                '''
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())