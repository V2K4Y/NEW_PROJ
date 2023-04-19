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
        q = '''
            SELECT ID, account_email, zoom_jwt_api_key, zoom_jwt_api_secret
            FROM eg_zoom_accounts_pool
            WHERE is_account_paid IS TRUE
            ORDER BY ID;
            '''
        db_result_zoom_accounts = await connection.fetch(q)

    list_to_update_cloud_storage_in_eg_zoom_accounts_pool = []
    for db_row_zoom_account in db_result_zoom_accounts:
        jwt_token = getWebApiJWTToken(db_row_zoom_account['zoom_jwt_api_key'], db_row_zoom_account['zoom_jwt_api_secret'])
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.zoom.us/v2//accounts/me/plans/usage"
        async with aiohttp.ClientSession() as session:
            resp = await session.get(url, headers=req_headers)
            resp_json = await resp.json()
        total_cloud_storage = float(resp_json['plan_recording']['free_storage'].split()[0])
        used_cloud_storage = float(resp_json['plan_recording']['plan_storage_usage'].split()[0])
        if resp_json['plan_recording']['plan_storage_usage'].split()[1] == 'GB':
            available_cloud_storage_in_mb = (total_cloud_storage - used_cloud_storage) * 1024
        else:
            available_cloud_storage_in_mb = (total_cloud_storage * 1024) - used_cloud_storage
        list_to_update_cloud_storage_in_eg_zoom_accounts_pool.append([available_cloud_storage_in_mb, db_row_zoom_account['account_email']])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET available_zoom_cloud_space_in_mb = $1 WHERE account_email = $2;"
            await connection.executemany(q, list_to_update_cloud_storage_in_eg_zoom_accounts_pool)
    print(">> Zoom Cloud Storage Usage updated successfully.")
            


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
