import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    client_ids = [405, 438, 454, 490, 504, 505, 556, 586, 627, 637, 638, 672, 709, 725, 812, 851, 974, 1027, 1110, 1146, 1316, 1926, 1951, 2145, 2499, 2551, 3056, 3115, 3272, 3273, 3290, 3517, 3658, 3913, 3941, 4188]
    clients_min_base_price = []
    for client_id in client_ids:
        clients_min_base_price.append([client_id, 'ft_reduce_min_base_price_to_10', '1'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = 'INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);'
            await connection.executemany(q, clients_min_base_price)

    print("Minimum base price for client's has been updated!" )

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())