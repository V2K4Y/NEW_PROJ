import os, dotenv
import asyncio, asyncpg

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_accounts_pool
                ADD COLUMN zoom_s2s_oauth_account_id TEXT,
                ADD COLUMN zoom_s2s_oauth_client_id TEXT,
                ADD COLUMN zoom_s2s_oauth_client_secret TEXT,
                ADD COLUMN zoom_s2s_oauth_access_token TEXT;
                '''
            await connection.execute(q)
    print(">> Added column for Server to Server OAuth Zoom account credentials.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())