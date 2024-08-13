from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
        for wlc in wl_clients:
            q = "SELECT ID FROM eg_%s_payment_transactions WHERE amount < 0;" % wlc['id']
            negative_transaction_available = await connection.fetchval(q)
            if negative_transaction_available:
                print('>>> Updating transactions for client', wlc['id'])
                async with connection.transaction():
                    q = "UPDATE eg_%s_payment_transactions SET amount = 0 WHERE amount < 0;" %  wlc['id']
                    await connection.execute(q)
                    q = "UPDATE all_wl_client_payment_transactions SET sale_amount = 0 WHERE sale_amount < 0 AND origin_wl_id = $1;"
                    await connection.execute(q, wlc['id'])
    print(">>> All the transactions have been rectified successfully!!!")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())