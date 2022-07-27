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
        # Fetch cache data from eg_cached_data_per_portal table
        q = "SELECT id, key_value FROM eg_cached_data_per_portal WHERE key_name = 'most_recent_current_affair_id' AND origin_wl_id = 1;"
        cached_data = await connection.fetchrow(q)

        if cached_data:
            async with connection.transaction():
                # Insert into eg_general_configurations_data
                q =  "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES('most_recent_current_affair_id', $1);"
                await connection.execute(q, cached_data['key_value'])

                # Delete record from eg_cached_data_per_portal
                q = "DELETE FROM eg_cached_data_per_portal WHERE ID = $1;"
                await connection.execute(q, cached_data['id'])

        print('Done')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())