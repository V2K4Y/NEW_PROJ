from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio, jwt, aiohttp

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
            q = "ALTER TABLE eg_zoom_accounts_pool ADD COLUMN zoom_user_id TEXT;"
            await connection.execute(q)
        q = '''
            SELECT ID, account_email, zoom_jwt_api_key, zoom_jwt_api_secret
            FROM eg_zoom_accounts_pool
            ORDER BY ID;
            '''
        db_result_zoom_accounts = await connection.fetch(q)

    db_update_data = []
    for db_row_zoom_account in db_result_zoom_accounts:
        print("Fetching user id for account:", db_row_zoom_account['account_email'])
        jwt_token = getWebApiJWTToken(db_row_zoom_account['zoom_jwt_api_key'], db_row_zoom_account['zoom_jwt_api_secret'])
        req_headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.zoom.us/v2/users/me"
        async with aiohttp.ClientSession() as session:
            resp = await session.get(url, headers=req_headers)
            resp_json = await resp.json()
        zoom_user_id = resp_json['id']
        db_update_data.append([db_row_zoom_account['id'], zoom_user_id])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_zoom_accounts_pool SET zoom_user_id = $2 WHERE ID = $1;"
            await connection.executemany(q, db_update_data)
            q = "ALTER TABLE eg_zoom_accounts_pool ALTER COLUMN zoom_user_id SET NOT NULL;"
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())