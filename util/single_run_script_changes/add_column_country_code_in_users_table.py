import os, json
from dotenv import load_dotenv
import asyncpg, asyncio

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
  
    async with pool.acquire() as connection:
        q = '''
            SELECT client_id FROM eg_whitelabel_client_features
            WHERE meta_key = 'ft_allow_international_currency';
            '''
        db_result_client_ids = await connection.fetch(q) 
        async with connection.transaction():
            for client in db_result_client_ids:
                q = "ALTER TABLE eg_%s_users ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;" % client['client_id']
                await connection.execute(q)
                q = "ALTER TABLE eg_%s_signup_temp_session ADD COLUMN phone_country_code VARCHAR(4) DEFAULT NULL;" % client['client_id']
                await connection.execute(q)
                print("phone_country_code column added for client -->", client['client_id'])
    
    print("All international client users tables and signup_temp_session tables are updated.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
