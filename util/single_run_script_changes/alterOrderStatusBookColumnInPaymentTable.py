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
                # First drop the column so that we don't get conversion error.
                q = '''
                    ALTER TABLE eg_1_payment_transactions
                    ALTER COLUMN order_status_book TYPE INTEGER USING order_status_book::INTEGER,
                    ALTER COLUMN order_status_book SET DEFAULT NULL;
                    '''
                await connection.execute(q)
                print(">> Deleted old order_status_book column!")
                # Add column with new int as datatype.
                q = "ALTER TABLE eg_1_payment_transactions ADD COLUMN order_status_book INTEGER DEFAULT NULL;"
                await connection.execute(q)
                print(">> Added column order_status_book with int as datatype!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())