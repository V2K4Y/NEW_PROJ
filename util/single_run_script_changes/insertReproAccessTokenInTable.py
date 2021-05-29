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
    key_name = 'repro_api_token'
    key_value = 'eyJhbGciOiJIUzUxMiJ9.eyJ1c2VySUQiOjYxMSwiaXNMb25nRXhwaXJhdGlvblRpbWUiOnRydWUsInN1YiI6ImVkdWdvcmlsbGFhcGlAcmVwcm9pbmRpYS5jb20iLCJpYXQiOjE2MjEyMzE5Nzh9.M2YqynI2fFg_kKneD8rO8CWeVX49TLy4xHVPtZlBvVx6d6wI4ol-zCWAR0bELFKllcuD6wpQ1eqAlUitza5jiQ'
    origin_wl_id = 1

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Insert the structured data into database table
            q = '''
                INSERT INTO eg_cached_data_per_portal (key_name, key_value, origin_wl_id, last_update_date)
                VALUES ($1, $2, $3, NOW() AT TIME ZONE 'UTC');
                '''
            await connection.execute(q, key_name, key_value, origin_wl_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
