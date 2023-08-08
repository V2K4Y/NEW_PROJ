from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg
import asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    non_autoload_keys = ['payu_merchant_key', 'payu_salt', 'social_login_fb_secret', 'json_owner_details', 'coupon_group_prices']   
    async with pool.acquire() as connection:
        async with connection.transaction():    
            q = "ALTER TABLE eg_whitelabel_client_meta ADD COLUMN auto_load BOOLEAN;"
            await connection.execute(q)
            q = "UPDATE eg_whitelabel_client_meta SET auto_load = TRUE WHERE NOT meta_key = ANY($1::TEXT[]);"
            await connection.execute(q, non_autoload_keys)
            print('>>>> Table Updated successfully!')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
