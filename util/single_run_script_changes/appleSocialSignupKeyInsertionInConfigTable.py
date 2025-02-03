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

async def insertConfig(pool, meta_key, meta_value):
    # Inserts or updates configuration data in the database
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value)
                VALUES ($1, $2)
                ON CONFLICT (meta_key)
                DO UPDATE SET meta_value = $2;
            '''
            await connection.execute(q, meta_key, escape.json_encode(meta_value))
    print(">>>>> %s Inserted" % meta_key)


async def processConfig(pool, private_key_filename, meta_key, config_data, key_name):
    # Processes the configuration by reading the private key and inserting it into the database.
    private_key_path = join(dirname(__file__), private_key_filename)
    if os.path.exists(private_key_path):
        with open(private_key_path, 'rb') as f:
            key_data = f.read()
        
        # Update key data in config
        config_data[key_name] = b64encode(key_data).decode('utf-8')
        
        # Insert configuration into the database
        await insertConfig(pool, meta_key, config_data)
    else:
        print(">>>>> %s not found" % private_key_filename)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # To insert apple social login configuration
    await processConfig(
        pool,
        "AuthKey_WHU637Q329.p8", 
        "apple_social_signup_configuration", 
        {
            'team_id': 'VX97G6ZC29',
            'apple_login_key_id': 'WHU637Q329',
            'apple_signin_token_verify_url': 'https://appleid.apple.com/auth/token'
        },
        'apple_login_api_key_data'
    )
    
    # To insert appstore admin account config for IAP
    await processConfig(
        pool,
        "AuthKey_3L5QR48589.p8", 
        "apple_appstore_admin_account_config", 
        {
            'app_store_connect_api_key_id': '3L5QR48589',
            'issuer_id': '7b88dc06-4e91-4826-b9c5-9dc63138483a'
        },
        'app_store_connect_api_key_data'
    )

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main()) 