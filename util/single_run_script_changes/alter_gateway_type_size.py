from os import getenv
from os.path import dirname, join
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
        async with connection.transaction():
            # Altering size of column gateway_type from 5 to 10.
            for wlc in wl_clients:
                print("Altering table for client ", wlc['id'])
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ALTER COLUMN gateway_type TYPE varchar(10);
                    ''' % wlc['id']
                await connection.execute(q)

                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ALTER COLUMN gateway_type TYPE varchar(10);
                    ''' % wlc['id']
                await connection.execute(q)
                
    print("Gateway_type size updated...")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())