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

    total_zoom_cloud_space_in_mb_for_paid_accounts = 5 * 1024
    # Hardcoding since currently we are having 5 GB of total space in our zoom paid accounts.
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_accounts_pool
                ADD COLUMN available_zoom_cloud_space_in_mb NUMERIC(7, 2),
                ADD COLUMN total_zoom_cloud_space_in_mb NUMERIC(7, 2);
                '''
            await connection.execute(q)
            print(">>> Added columns available_zoom_cloud_space_in_mb and total_zoom_cloud_space_in_mb in eg_zoom_accounts_pool table")
            
            await connection.execute("UPDATE eg_zoom_accounts_pool SET available_zoom_cloud_space_in_mb = 0 WHERE is_account_paid IS TRUE;")
            print(">>> SET available_zoom_cloud_space_in_mb to zero for paid accounts")

            q = 'UPDATE eg_zoom_accounts_pool SET total_zoom_cloud_space_in_mb = $1 WHERE is_account_paid IS TRUE;'
            await connection.execute(q, total_zoom_cloud_space_in_mb_for_paid_accounts)
            print(">>> SET total_zoom_cloud_space_in_mb for paid accounts")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())