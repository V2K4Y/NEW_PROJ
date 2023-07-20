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
            # Add constraint NOT NULL for Server to Server OAuth and zoom SDK columns
            q = '''
                ALTER TABLE eg_zoom_accounts_pool
                ALTER COLUMN zoom_sdk_client_id SET NOT NULL,
                ALTER COLUMN zoom_sdk_client_secret SET NOT NULL,
                ALTER COLUMN zoom_s2s_oauth_account_id SET NOT NULL,
                ALTER COLUMN zoom_s2s_oauth_client_id SET NOT NULL,
                ALTER COLUMN zoom_s2s_oauth_client_secret SET NOT NULL,
                ALTER COLUMN zoom_s2s_oauth_access_token SET NOT NULL;
                '''
            await connection.execute(q)
    print("==> Updated Server to Server OAuth and zoom SDK columns in zoom account table as NOT NUll.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())