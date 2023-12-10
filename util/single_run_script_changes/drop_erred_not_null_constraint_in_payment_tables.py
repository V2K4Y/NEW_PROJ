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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
        
        async with connection.transaction():
            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ALTER COLUMN package_id DROP NOT NULL;
                    ''' % wlc['id']
                await connection.execute(q)

                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ALTER COLUMN package_id DROP NOT NULL;
                    ''' % wlc['id']
                await connection.execute(q)

                print('>> Dropped Constraints for ', wlc['domain'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())