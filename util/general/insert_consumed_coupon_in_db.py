import os, asyncpg, asyncio
from dotenv import load_dotenv
from uuid import uuid4
from datetime import datetime, timedelta
from dateutil import tz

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
    client_id = 5605 # https://poojamehtaacademy.in
    coupon_data = [[10, 3, uuid4().hex[:10], 0.00, 0.00, 0.00, 1, 1, 1, 100, (datetime.now() + timedelta(days=90)).replace(tzinfo=tz.gettz('UTC'))],[12, 3, uuid4().hex[:10], 0.00, 0.00, 0.00, 1, 1, 1, 100, (datetime.now() + timedelta(days=90)).replace(tzinfo=tz.gettz('UTC'))]]
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_%s_coupons (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, activation_count, per_user_count, percent_discount, expiry_date)
                VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                ''' % client_id
            await connection.executemany(q, coupon_data)

    print(">> Consumed coupons inserted successfully.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())