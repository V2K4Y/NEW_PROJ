import asyncio, asyncpg, os
from dotenv import load_dotenv
from os import getenv

# Load environment variables
dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

# PostgreSQL configuration
PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

# List of client IDs for which to add the meta_key
CLIENT_IDS = [123, 680, 1483, 1406, 1926, 1989, 2780, 2373, 3301, 3450, 3848, 3931, 4235, 4185, 3967, 4653, 4608, 4922, 4816]

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Create list of tuples with client_id, meta_key, and meta_value
            meta_data = [(client_id, 'ft_hide_homepage_stats', '1') for client_id in CLIENT_IDS]
            # Insert query
            q = """
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                VALUES ($1, $2, $3)
                ON CONFLICT (client_id, meta_key)
                DO UPDATE SET meta_value = $3;
                """
            await connection.executemany(q, meta_data) 
            print("Meta data 'ft_hide_homepage_stats' successfully inserted for %s clients." % len(CLIENT_IDS))

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
