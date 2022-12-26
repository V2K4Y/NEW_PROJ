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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    paypal_client_id = None
    paypal_client_secret = None
    origin_wl_id = None
    webhook_id = None     # Optional

    if paypal_client_id == None or paypal_client_secret == None or origin_wl_id == None:
        print("Please provide all required fields!!!!")
        return

    async with pool.acquire() as connection:
        async with connection.transaction():
            paypal_credentials = {'client_id' : paypal_client_id, 'client_secret' : paypal_client_secret, 'webhook_id' : webhook_id}
            q = "INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) VALUES ($1, $2, $3);"
            await connection.execute(q, origin_wl_id, 'ft_custom_paypal_json', escape.json_encode(paypal_credentials))
            print(">>> PayPal payment successfully integrated")
            

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())