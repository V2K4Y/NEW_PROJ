# Internal libraries
import os, json, base64
import asyncio
from datetime import datetime

# External libraries
from dotenv import load_dotenv
import asyncpg, aiohttp
from dateutil import tz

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
HOME_URL = os.getenv('HOME_URL')

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    meta_keys_for_access_token_and_refresh_token_config_mapping = {
        'dropbox_move_data_from_temp_to_live_video_folder_refresh_token_config' : 'dropbox_move_data_from_temp_to_live_video_folder_access_token', 
        'dropbox_project_everest_folder_refresh_token_config' : 'dropbox_project_everest_folder_access_token'
    }
    if HOME_URL == 'https://stgtestseries.edugorilla.com':
        del meta_keys_for_access_token_and_refresh_token_config_mapping['dropbox_move_data_from_temp_to_live_video_folder_refresh_token_config']

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'refreshDropboxAccessToken.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        q = "SELECT meta_key, meta_value FROM eg_general_configurations_data WHERE meta_key = ANY($1::TEXT[]);"
        db_result_refresh_configs = await connection.fetch(q, meta_keys_for_access_token_and_refresh_token_config_mapping.keys())

    if HOME_URL != 'https://stgtestseries.edugorilla.com' and db_result_refresh_configs is None:
        print(">> Cannot renew access token as the refresh token is not available.")
        return

    # Make API call using "refresh_config" to get "access_token"
    for db_result_row in db_result_refresh_configs:
        refresh_config = json.loads(db_result_row['meta_value'])
        auth_headers = base64.b64encode(("%s:%s" % (refresh_config['app_key'], refresh_config['app_secret'])).encode("utf-8")).decode("utf-8")
        print('App_key: %s, App_Secret: %s' % (refresh_config['app_key'], refresh_config['app_secret']))
        req_headers = {
            'Authorization': 'Basic %s' % auth_headers,
            'Content-Type': 'application/x-www-form-urlencoded'
        }
        data = {
            "refresh_token": refresh_config['refresh_token'],
            "grant_type": "refresh_token"
        }
        url = "https://api.dropbox.com/oauth2/token"
        async with aiohttp.ClientSession() as session:
            resp = await session.post(url, data = data, headers = req_headers)
            if resp.status == 200:
                access_token = (await resp.json())['access_token']
            else:
                error_msg = await resp.text()
                raise Exception(error_msg)
            
        # Update "access_token" in DB and update the cron run date
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_general_configurations_data SET meta_value = $1 WHERE meta_key = $2;"
                await connection.execute(q, access_token, meta_keys_for_access_token_and_refresh_token_config_mapping[db_result_row['meta_key']])   
    # Update the cron last run date
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())