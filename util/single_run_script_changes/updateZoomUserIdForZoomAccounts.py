import os, asyncpg, asyncio, aiohttp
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

ZOOM_ACCOUNT_EMAIL_LIST = []

async def main():
    if not ZOOM_ACCOUNT_EMAIL_LIST:
        print("Empty List! Please add zoom accounts email in list to update zoom user id.")
        return
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, account_email, zoom_s2s_oauth_access_token
            FROM eg_zoom_accounts_pool
            WHERE account_email = ANY($1::TEXT[])
            ORDER BY ID;
            '''
        db_result_zoom_accounts = await connection.fetch(q, ZOOM_ACCOUNT_EMAIL_LIST)

    db_update_data = []
    for db_row_zoom_account in db_result_zoom_accounts:
        print("Fetching user id for account:", db_row_zoom_account['account_email'])
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % db_row_zoom_account['zoom_s2s_oauth_access_token']
        }
        url = "https://api.zoom.us/v2/users/me"
        async with aiohttp.ClientSession() as session:
            resp = await session.get(url, headers=req_headers)
            resp_json = await resp.json()
        zoom_user_id = resp_json['id']
        db_update_data.append([zoom_user_id, db_row_zoom_account['id']])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET zoom_user_id = $1 WHERE ID = $2;"
            await connection.executemany(q, db_update_data)
            print("Zoom user id has been updated!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())