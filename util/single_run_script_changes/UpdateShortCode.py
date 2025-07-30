import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
import json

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    allowed_shortcodes = json.dumps(["user_name", "user_phone", "user_email", "company_name", "company_email", "company_logo_header_url", "company_website_url", "company_facebook_url", "company_twitter_url", "company_youtube_url", "company_linkedin_url", "company_admin_name", "company_admin_email", "pack_name", "pack_validity", "pack_description", "pack_curr_price", "pack_orig_price", "pack_final_amount_paid", "pack_client_earning", "l5_test_count", "product_type", "purchase_datetime", "payment_gateway_type", "local_transaction_id", "payment_gateway_transaction_id"])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_notifications SET allowed_shortcodes=$1 WHERE ID=$2;"
            await connection.execute(q, allowed_shortcodes, 5)
        print(">>>> allowed_shortcodes updated successfully.")
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())