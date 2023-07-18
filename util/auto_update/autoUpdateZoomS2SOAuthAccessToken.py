import os
import base64
import asyncio, asyncpg, aiohttp
from datetime import datetime
from dateutil import tz
from dotenv import load_dotenv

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

async def getUpdatedAccessToken(account_id, client_id, client_secret):
    joined_string_client_id_and_secret = '%s:%s' % (client_id, client_secret)
    encoded_client_id_and_secret = base64.b64encode(bytes(joined_string_client_id_and_secret, "utf-8")).decode("utf-8")
    req_headers = {
        'Authorization': 'Basic %s' % encoded_client_id_and_secret
    }
    req_body = {
        'grant_type': 'account_credentials',
        'account_id': account_id
    }
    url = "https://zoom.us/oauth/token"
    async with aiohttp.ClientSession() as session:
        resp = await session.post(url, headers=req_headers, data=req_body)
        if resp.status == 200:
            resp_json = await resp.json()
            return resp_json['access_token']


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_cron_services 
            WHERE script_name = 'autoUpdateZoomS2SOAuthAccessToken.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        q = '''
            SELECT zoom_s2s_oauth_account_id, zoom_s2s_oauth_client_id, zoom_s2s_oauth_client_secret
            FROM eg_zoom_accounts_pool
            WHERE is_account_paid IS TRUE;
            '''
        paid_zoom_accounts = await connection.fetch(q)
    update_zoom_access_tokens = []
    for paid_zoom_account in paid_zoom_accounts:
        updated_access_token = await getUpdatedAccessToken(paid_zoom_account['zoom_s2s_oauth_account_id'], paid_zoom_account['zoom_s2s_oauth_client_id'], paid_zoom_account['zoom_s2s_oauth_client_secret'])
        if updated_access_token:
            update_zoom_access_tokens.append([updated_access_token, paid_zoom_account['zoom_s2s_oauth_account_id']])
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_zoom_accounts_pool
                SET zoom_s2s_oauth_access_token = $1
                WHERE zoom_s2s_oauth_account_id = $2;
                '''
            await connection.executemany(q, update_zoom_access_tokens)
            print(">> Updated Access tokens for Server to Server OAuth Zoom account credentials.")

            # Update the cron last run date
            q = '''
                INSERT INTO eg_cron_services_log (cron_id, date_created) 
                VALUES ($1, $2);
                '''
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())