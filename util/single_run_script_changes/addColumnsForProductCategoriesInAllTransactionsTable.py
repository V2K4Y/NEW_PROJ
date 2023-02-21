import os, dotenv
import asyncio, asyncpg

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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
                ALTER TABLE all_wl_client_payment_transactions
                    ADD COLUMN ts_amount NUMERIC(7, 2),
                    ADD COLUMN pi_amount NUMERIC(7, 2),
                    ADD COLUMN book_amount NUMERIC(7, 2),
                    ADD COLUMN vdco_amount NUMERIC(7, 2),
                    ADD COLUMN ebco_amount NUMERIC(7, 2),
                    ADD COLUMN lcco_amount NUMERIC(7, 2);
                '''
            await connection.execute(q)
    print(">> Added columns for product categories in all_wl_client_payment_transactions!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
