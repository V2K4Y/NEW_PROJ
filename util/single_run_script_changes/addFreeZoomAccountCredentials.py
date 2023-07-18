import os, dotenv
import asyncio, asyncpg
from datetime import datetime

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


# Please enter the account credentials in format- [[account_email, account_name, account_password, zoom_sdk_client_id, zoom_sdk_client_secret, zoom_s2s_oauth_account_id, zoom_s2s_oauth_client_id, zoom_s2s_oauth_client_secret].....]
LIST_FREE_ZOOM_ACCOUNT_CREDENTIALS = []

async def main() -> None:
    if not LIST_FREE_ZOOM_ACCOUNT_CREDENTIALS:
        return print("Empty List! Please add LIST_FREE_ZOOM_ACCOUNT_CREDENTIALS!")

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Dropping not null constraint from the column since no longer required.
            await connection.execute("ALTER TABLE eg_zoom_accounts_pool ALTER COLUMN zoom_jwt_api_key DROP NOT NULL;")
            await connection.execute("ALTER TABLE eg_zoom_accounts_pool ALTER COLUMN zoom_jwt_api_secret DROP NOT NULL;")
            await connection.execute("ALTER TABLE eg_zoom_accounts_pool ALTER COLUMN zoom_user_id DROP NOT NULL;")
            q = '''
                INSERT INTO eg_zoom_accounts_pool (account_email, account_name, account_password, zoom_sdk_client_id, zoom_sdk_client_secret, zoom_s2s_oauth_account_id, zoom_s2s_oauth_client_id, zoom_s2s_oauth_client_secret, is_account_paid, max_participants, date_of_birth)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, False, 100, '1985-12-01')
                '''
            await connection.executemany(q, LIST_FREE_ZOOM_ACCOUNT_CREDENTIALS)
    print(">> Account credentials successdully inserted into the table.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())