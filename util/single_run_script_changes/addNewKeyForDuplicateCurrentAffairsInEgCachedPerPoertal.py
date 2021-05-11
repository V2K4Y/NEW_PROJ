import os
from dotenv import load_dotenv
import asyncpg, asyncio
from uuid import uuid4
from datetime import datetime
from dateutil import tz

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
        async with connection.transaction():
            q = '''
                INSERT INTO eg_cached_data_per_portal(key_name, key_value, last_update_date, origin_wl_id)
                VALUES('duplicate_current_affairs_secret_key', $1, $2, 1)
                '''
            await connection.execute(q, uuid4().hex, datetime.utcnow().replace(tzinfo=tz.gettz('UTC')))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
