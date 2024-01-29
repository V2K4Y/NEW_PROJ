from base64 import b64encode
from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
import os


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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size = 1, max_size = 1)
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value)
                VALUES ($1, $2);
                '''
            await connection.execute(q, 'apple_social_signup_configuration', escape.json_encode(apple_appstore_admin_account_config))
    print(">>>>>>> Key Inserted")

if __name__ == '__main__':
    private_key_path = join(dirname(__file__),"AuthKey_72XKSADBFQ.p8")
    if os.path.exists(private_key_path):
        with open(private_key_path, 'rb') as f:
            key_data = f.read()
    
        apple_appstore_admin_account_config = {
            'team_id': 'G88K5TPZ5N',
            'apple_login_key_id': '72XKSADBFQ',
            'apple_login_api_key_data': b64encode(key_data).decode('utf-8'),
            'apple_signin_token_verify_url' : 'https://appleid.apple.com/auth/token'
        }
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main())
    else:
        print(">>>>>>> File not found")