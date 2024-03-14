import os, json, csv
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape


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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    ios_app_data_ds = [
        [
            161, # client id
            'apple_social_signup_conf', 
            escape.json_encode({
                    "team_id": "<string>",
                    "apple_login_key_id": "<string>",
                    "apple_login_api_key_data": "<string>",
                    "apple_signin_token_verify_url": "<string>"
            })
        ],
        [
            161, # client id
            'apple_appstore_admin_acc',
            escape.json_encode({
                "app_store_connect_api_key_id": "<string>",
                "app_store_connect_api_key_data": "<string>",
                "issuer_id": "<string>"
            })
        ]  
    ]

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) 
                VALUES ($1, $2, $3) 
                ON CONFLICT (client_id, meta_key) DO NOTHING;
                '''
            await connection.executemany(q, ios_app_data_ds)
            print(">> Rows inserted in eg_whitelabel_client_features")
        
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
