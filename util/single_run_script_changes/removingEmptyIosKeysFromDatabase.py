import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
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
            q = "DELETE FROM eg_whitelabel_client_features WHERE meta_key = $1 AND meta_value = $2;"
            await connection.execute(q, 'ft_ios_app_created', '{}')

    print("All 'ft_ios_app_created' empty keys are deleted")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())