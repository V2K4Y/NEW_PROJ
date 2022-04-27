from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    offer_info_ds = {
        "target_url": "",
        "image_urls": [None, "/static/images/offer_images/default_android_banner.jpg"]
    }

    for wlc in wl_clients:
        async with pool.acquire() as connection:
            q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key = ANY($2::TEXT[]);"
            meta_keys = ['ft_show_news_and_current_affairs', 'ft_show_quizes']
            db_result_rows_client_features = await connection.fetchval(q, wlc['id'], meta_keys)
            # Checking if both show quizes and show daily news and articles are not allowed to client
            if not db_result_rows_client_features:
                offer_type = 1   # Branding offers
                is_offer_available = False
                q = "SELECT offer_info FROM  eg_%s_offers WHERE offer_type = $1" % wlc['id']
                db_result_available_offer = await connection.fetch(q, offer_type)
                if db_result_available_offer:
                    for offer in db_result_available_offer:
                        offer_info = escape.json_decode(offer['offer_info'])
                        if offer_info["image_urls"][1]:
                            is_offer_available = True
                            break
                # Checking if client is not already added any branding offer
                if not is_offer_available:
                    async with connection.transaction():
                        print('>> Inserting row into:', wlc['domain'])
                        q = "INSERT INTO eg_%s_offers(offer_name, offer_info, offer_type, package_id, popularity, android_only, book_package_id, mi_package_id) VALUES($1, $2, $3, $4, $5, $6, $7, $8);" % wlc['id']
                        await connection.execute(q, "Default Android Offer", escape.json_encode(offer_info_ds), 1, None, 0, True, None, None)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())