import os, asyncpg, asyncio, jwt, aiohttp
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


def getWebApiJWTToken(api_key, api_secret):
    payload = {
        "iss": api_key,
        "exp": 1496091964000
    }
    return jwt.encode(payload, api_secret, algorithm="HS256").decode("utf-8")


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                    ADD COLUMN zoom_meeting_start_url TEXT,
                    ADD COLUMN recording_enabled BOOLEAN DEFAULT NULL,
                    ADD COLUMN dropbox_recorded_video_path TEXT,
                    ADD COLUMN dropbox_recorded_video_id TEXT;
                '''
            await connection.execute(q)
        q = '''
            SELECT SLC.ID AS schedule_id, SLC.zoom_meeting_id, ZAP.account_email, ZAP.zoom_jwt_api_key, ZAP.zoom_jwt_api_secret
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id;
            '''
        db_result_active_zoom_sessions = await connection.fetch(q)

    db_update_data = []
    for db_row_zoom_account in db_result_active_zoom_sessions:
        print("Fetching session join URL for account:", db_row_zoom_account['account_email'])
        jwt_token = getWebApiJWTToken(db_row_zoom_account['zoom_jwt_api_key'], db_row_zoom_account['zoom_jwt_api_secret'])
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.zoom.us/v2/meetings/%s" % db_row_zoom_account['zoom_meeting_id']
        async with aiohttp.ClientSession() as session:
            resp = await session.get(url, headers=req_headers)
            resp_json = await resp.json()
        zoom_meeting_start_url = resp_json['start_url']
        db_update_data.append([db_row_zoom_account['schedule_id'], zoom_meeting_start_url])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_scheduled_live_classes SET zoom_meeting_start_url = $2 WHERE ID = $1;"
            await connection.executemany(q, db_update_data)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())