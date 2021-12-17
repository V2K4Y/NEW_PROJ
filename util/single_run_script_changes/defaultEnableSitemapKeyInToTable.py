import os
from dotenv import load_dotenv
import asyncpg, asyncio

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

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
        print('>> Aggregated data of wl_clients')

        batch_size = 100
        for wl_idx in range(0, len(wl_clients), batch_size):
            curr_batch_wl_clients = wl_clients[wl_idx : wl_idx + batch_size]
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3)"
                    await connection.execute(q, wlc['id'], 'ft_update_sitemap', '1')

        async with connection.transaction():
            q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = $1;"
            await connection.execute(q, 'ft_allow_sitemap')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
