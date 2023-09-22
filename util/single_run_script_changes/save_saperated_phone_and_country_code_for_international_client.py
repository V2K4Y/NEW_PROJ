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
    USER_PHONE_NUMBER_FILE = os.path.join(os.path.dirname(__file__), 'user_phone_number.json')

    with open(USER_PHONE_NUMBER_FILE, 'r') as file:
        data = json.load(file)
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            for client_id, phone_details in data.items():
                q = "UPDATE eg_%s_users SET user_phone = $1, phone_country_code = $2 WHERE user_phone = $3;" % client_id
                values = [(phone_detail[1], phone_detail[2], phone_detail[0]) for phone_detail in phone_details]
                await connection.executemany(q, values)
                print("Phone number is updated for client --->", client_id)
            print("All international client phone number updated.")
                
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())