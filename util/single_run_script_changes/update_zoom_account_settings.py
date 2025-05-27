import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
import requests, json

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
    account_emails = ['noo@sych.store', 'zoomliveclassacc2@gmail.com', 'Everseamazing@claudette31.store', 'darrel023@ves.ink']
    try:   
        pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
        async with pool.acquire() as connection:
            q = "SELECT account_email, zoom_s2s_oauth_access_token FROM eg_zoom_accounts_pool WHERE account_email = ANY($1::TEXT[]);"
            db_result_access_tokens = await connection.fetch(q, account_emails)
        # Replace this with your actual Zoom OAuth access token
        for zoom_acc_data in db_result_access_tokens:
            headers = {
                "Authorization": "Bearer {}".format(zoom_acc_data['zoom_s2s_oauth_access_token']),
                "Content-Type": "application/json"
            }

            url = "https://api.zoom.us/v2/accounts/me/settings"

            payload = {
                "in_meeting": {
                    "whiteboard": False
                }
            }
            # Serialize manually
            response = requests.patch(url, headers=headers, data=json.dumps(payload))
            # API returns 204 on success
            if response.status_code == 204:
                print("Successfully disabled Whiteboard classic for account: %s" % zoom_acc_data['account_email'])
            else:
                print()
                print("Failed to update for account: %s" % zoom_acc_data['account_email'])
                print()
    except Exception as e:
        print("An error occurred: {}".format(str(e)))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
