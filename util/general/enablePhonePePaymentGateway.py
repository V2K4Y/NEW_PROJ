from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
from tornado.web import escape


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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    merchant_id = None
    salt_key = None
    origin_wl_id = None
    key_index = None
    meta_keys = ['ft_allow_runtime_revenue_sharing', 'ft_allow_international_currency']

    if None in [merchant_id, salt_key, origin_wl_id, key_index]:
        print("Please provide all required fields!!!!")
        return

    async with pool.acquire() as connection:
        q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[])"
        db_result_features_data = await connection.fetch(q, origin_wl_id, meta_keys)
        if len(db_result_features_data) == 2:
            print("As both T+2 and international currency are enabled for the client, So phonepe can not be enabled.")
            return
        elif len(db_result_features_data) == 1:
            print("For enabling phonepe remove %s key first." % db_result_features_data[0]['meta_key'])
            return
        async with connection.transaction():
            phonepe_credentials = {'merchant_id' : merchant_id, 'salt_key' : salt_key, 'key_index' : key_index}
            q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);"
            await connection.execute(q, origin_wl_id, 'ft_custom_phonepe_json', escape.json_encode(phonepe_credentials))
    
    print(">>> Phone Pe payment successfully integrated")
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())