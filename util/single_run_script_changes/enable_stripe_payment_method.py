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
    origin_wl_id = None
    if origin_wl_id is None:
        print("Please provide all required fields!!!!")
        return

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key
            FROM eg_whitelabel_client_features
            WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
            '''
        db_result_client_feature = await connection.fetch(q, origin_wl_id, ["pg_no_paytm", "ft_custom_paypal_json", "pg_no_razorpay"])
        client_features = []
        for row in db_result_client_feature:
            client_features.append(row['meta_key'])
        if 'pg_no_paytm' not in client_features:
            print("Stripe can't be enabled.\nPaytm payment is enabled for the client.")
            return
        elif 'pg_no_razorpay' not in client_features:
            print("Stripe can't be enabled.\nRazorpay payment is enabled for the client.")
            return
        elif "ft_custom_paypal_json" in client_features:
            print("Stripe can't be enabled.\nPaypal payment is enabled for the client.")
            return
        
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features   
                (client_id, meta_key, meta_value)
                VALUES($1, $2, $3)
                ON CONFLICT(client_id, meta_key) DO NOTHING;
                '''
            await connection.execute(q, origin_wl_id, 'ft_stripe_enabled', '1')

    print("Stripe enabled successfully for the portal !!!")
    

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
