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
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')

    # Update table schema
    for wlc in wl_clients:
        async with pool.acquire() as connection:
            async with connection.transaction():
                print('>> Alter table structure for:', wlc['domain'])
                q = "ALTER TABLE eg_%s_user_report ADD COLUMN test_difficulty NUMERIC(1);" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_user_report ADD COLUMN test_comment TEXT;" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_user_report ALTER COLUMN test_rating DROP DEFAULT;" % wlc['id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_user_report ALTER COLUMN test_rating DROP NOT NULL;" % wlc['id']
                await connection.execute(q)

    # Setting the previously set 0 values to default NULL, for data consistencey
    for wlc in wl_clients:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_%s_user_report SET test_rating=NULL WHERE test_rating=0;" % wlc['id']
                await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())