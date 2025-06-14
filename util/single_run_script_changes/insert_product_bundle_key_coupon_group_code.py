from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
from tornado import escape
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

    '''
    Store default coupon groups for product bundle key
    The product bundle key supports only the following types of coupon groups: Type A, Type B, All L2 Packages and Premium Package. These groups collectively cover all test series activation keys.
    Coupon Group Codes with validity 30, 90, 180 and 365 days validity are as follows
    validity                -  30    90   180   365
    1. Type A               : 1000, 1015, 1060, 1001
    2. Type B               : 1002, 1009, 1054, 1003
    3. All L2 Packages      : 1100, 1101, 1102, 1096
    4. Premium Package	    : 1059, 1064, 1089, 1012
    '''

    key = 'product_bundle_key_coupon_group_codes'
    coupon_groups = ['1000', '1015', '1060', '1001', '1002', '1009', '1054', '1003', '1100', '1101', '1102', '1096', '1059', '1064', '1089', '1012']
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value)
                VALUES ($1, $2);
                '''
            await connection.execute(q, key, escape.json_encode(coupon_groups))
    
    print('>>>> Coupon code inserted successfully!')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
