import os, asyncpg, asyncio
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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
        coupon_group_id = await connection.fetchval("SELECT ID FROM eg_coupon_groups WHERE group_code = '1097'")
        async with connection.transaction():
            for wlc in wl_clients:
                print("Updating coupon group id for client %s" % wlc['id'])
                q = '''
                    UPDATE eg_%s_coupons
                    SET coupongroup_id = $1
                    WHERE coupon_type = ANY($2::INT[]);
                    ''' % wlc['id']
                await connection.execute(q, coupon_group_id, [7, 8, 9])
    print("All Coupons for Live Class, Video Course, and E-Library coupons transferred to the coupon group 1097!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())