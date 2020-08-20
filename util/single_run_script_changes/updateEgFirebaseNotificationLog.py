from os import getenv
from os.path import dirname, join, exists, basename
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Update table schema
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_firebase_notification_log
                ADD COLUMN origin_wl_id INTEGER,
                ADD FOREIGN KEY(origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                ''' # NOT Setting origin_wl_id AS NOT NULL NOW but need to set NOT NULL later
            await connection.execute(q)
            q = "UPDATE eg_firebase_notification_log SET origin_wl_id = 1;"  # UPDATING origin_wl_id to 1 for every column as at the time of writing, notifcation was only enabled for us and no wl clients
            await connection.execute(q)
            q = "ALTER TABLE eg_firebase_notification_log ALTER COLUMN origin_wl_id SET NOT NULL;" # UPDATING origin_wl_id to be NOT NULL
            await connection.execute(q)

            q = "ALTER TABLE eg_firebase_notification_log ADD COLUMN user_id INTEGER;"
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())