import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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

    origin_wl_id = None
    razorpay_api_key = None
    razorpay_api_secret = None
    razorpay_webhook_secret = None

    if origin_wl_id == None or razorpay_api_key == None or razorpay_api_secret == None or razorpay_webhook_secret == None:
        print("Please provide all required fields!!!!")
        return
    
    async with pool.acquire() as connection:
        q = '''
            SELECT COUNT(meta_value)
            FROM eg_whitelabel_client_features
            WHERE meta_key = $1 AND client_id = $2;
            '''
        db_result_features = await connection.fetchval(q, 'pg_no_razorpay', origin_wl_id)

        if db_result_features != 0:
            print(">>> Razorpay is disabled, please enable it first from toggle feature.")
            return

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Enabling custom Razorpay and disabling Paytm.
            razorpay_ceredentials = {'razorpay_api_key': razorpay_api_key, 'razorpay_api_secret': razorpay_api_secret, 'razorpay_webhook_secret': razorpay_webhook_secret}
            insertion_data = [[origin_wl_id, 'ft_custom_razorpay', escape.json_encode(razorpay_ceredentials)], [origin_wl_id, 'pg_no_paytm', '1']]
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                VALUES ($1, $2, $3)
                ON CONFLICT(client_id, meta_key) DO UPDATE
                SET meta_value = $3;
                '''
            await connection.executemany(q, insertion_data)

        print(">>>> Data inserted successfully...")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
