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
    recent_current_affair_id = 260660
    target_current_affair_id = 824
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_current_affairs WHERE ID = $1;"
            await connection.execute(q, target_current_affair_id)
            q =  '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES('most_recent_current_affair_id', $1)
                ON CONFLICT(meta_key)
                DO UPDATE SET meta_value = $1;
                '''
            await connection.execute(q, str(recent_current_affair_id))
            
    print('Done!')


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
