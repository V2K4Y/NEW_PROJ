from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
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
    non_autoload_keys = ["url_refund_policy", "header_logo_redirect_url", "url_youtube", "url_sitemap", "notif_email", "url_contact_us", "show_whatsapp_contact", "url_privacy_policy", "url_blog", "social_login_fb_secret", "bank_ac_holder_name", "url_facebook", "client_onboard_amount", "url_terms_and_conditions", "payu_salt", "payu_merchant_key", "app_links", "logo_footer", "url_advertise_with_us", "custom_footer_color_code", "url_linkedin", "bank_name", "notif_delivery_agent", "bank_ifsc", "coupon_group_prices", "bank_ac_no", "url_disclaimer", "url_about_us", "url_instagram", "url_twitter", "json_owner_details", ]   
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_whitelabel_client_meta SET auto_load = NULL WHERE meta_key = ANY($1::TEXT[]);"
            await connection.execute(q, non_autoload_keys)
            print('>>>> Table Updated successfully!')
    

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
