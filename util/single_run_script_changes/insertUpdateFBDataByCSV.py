import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
import csv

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

    fb_credential_mapping = dict()
    with open('fb_credential.csv', 'r') as csvfile:
        fb_credentials_row = csv.reader(csvfile)
        fb_credential_mapping = {_[0]: [_[1], _[2]]for _ in fb_credentials_row}
        
    async with pool.acquire() as connection:
        q = "SELECT package_name, social_signin_credentials FROM eg_android_app_packages WHERE package_name = ANY($1::TEXT[]);"
        db_result_social_signin_credentials = await connection.fetch(q, fb_credential_mapping.keys())
    package_name_and_social_signin_credentials_list_to_update = []
    for row in db_result_social_signin_credentials:
        print(row)
        social_signin_credentials = dict() if row['social_signin_credentials'] is None else escape.json_decode(row['social_signin_credentials'])
        social_signin_credentials['fb_app_id']  = fb_credential_mapping[row['package_name']][0]
        social_signin_credentials['fb_app_secret'] = fb_credential_mapping[row['package_name']][1]
        package_name_and_social_signin_credentials_list_to_update.append(
            [escape.json_encode(social_signin_credentials), row['package_name']]
        )

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_android_app_packages
                SET social_signin_credentials = $1
                WHERE package_name = $2 ;
                '''
            await connection.executemany(q, package_name_and_social_signin_credentials_list_to_update)
            
    print("social_signin_credentials Successfully Updated")        
                
                
                
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())