import os
from dotenv import load_dotenv
import asyncpg, asyncio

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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_coupon_groups WHERE group_code = '1098';"
        coupon_group_id = await connection.fetchval(q)
        print(">>> coupon group id fetched")
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID"
        client_ids_db_result = await connection.fetch(q)
        print(">>> All clients ids fecthed")
        print(">>> Updating coupon type")
        for client_id in client_ids_db_result:
            print(">>> Updating for client %s" % client_id['id'])
            async with connection.transaction():
                q = '''
                    UPDATE eg_%s_coupons
                    SET coupon_type = $1
                    WHERE coupongroup_id = $2;
                    ''' % client_id['id']
                await connection.execute(q, 10, coupon_group_id)
        print(">>> Updation completed")
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())