import os, asyncpg, asyncio, jwt, aiohttp
from dotenv import load_dotenv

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

AUTH_COLUMNS_LIST = [['teyawaj197@fxseller.com', 'EfAnB8UQziE9PD_8YqmKQ', 'Z4scM84RyjCZhIA03p3EN5qogWJoPOw4'], ['hodove9480@bushdown.com', 'M4MK1Z1qSKex8HmwxSYTjQ', 'X3Vu90SdOaORb09rPzkhLLBxsle2J2S9']]

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_accounts_pool 
                ADD COLUMN zoom_sdk_client_id TEXT,
                ADD COLUMN zoom_sdk_client_secret TEXT;
                '''
            await connection.execute(q)
            # Updating the credentials manually here.
            q = '''
                UPDATE eg_zoom_accounts_pool
                SET zoom_sdk_client_id = $2, zoom_sdk_client_secret = $3
                WHERE account_email = $1;
                '''
            await connection.executemany(q, AUTH_COLUMNS_LIST)
            #  Setting not null constraint to the auth columns
            q = '''
                ALTER TABLE eg_zoom_accounts_pool
                    ALTER COLUMN zoom_sdk_client_id SET NOT NULL,
                    ALTER COLUMN zoom_sdk_client_secret SET NOT NULL;
                '''
            await connection.execute(q)
    print(">> Added columns zoom_sdk_client_id and zoom_sdk_client_secret")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())