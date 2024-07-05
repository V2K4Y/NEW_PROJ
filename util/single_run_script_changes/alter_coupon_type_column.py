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
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_client_ids = await connection.fetch(q)
        client_ids_list = [_['id'] for _ in db_result_client_ids]
        async with connection.transaction():
            for client_id in client_ids_list:
                q = '''
                    ALTER TABLE eg_%s_coupons
                    ALTER COLUMN coupon_type TYPE NUMERIC(2,0);
                    ''' % client_id
                await connection.execute(q)
                print("Coloum altered for client %s" % client_id)
              
    print("==> All Columns altered")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())