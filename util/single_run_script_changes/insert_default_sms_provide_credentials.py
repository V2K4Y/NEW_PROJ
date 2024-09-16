import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape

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

    credentials_data = {}
    if not credentials_data:
        return print("Please enter the credentials_data")
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES($1, $2);"
            await connection.execute(q, 'default_sms_cred_and_templates',escape.json_encode(credentials_data))
            
    print(">>> Default SMS provider Access Key Inserted successfully.")
                

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())