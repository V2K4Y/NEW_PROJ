import os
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
    api_key = 'Os7RyBpqHMlvtYcA8y8aoqmEzMQCHAvC'
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Insert new cron service
            q = "INSERT INTO eg_cron_services (script_name) VALUES ($1);"
            await connection.execute(q, 'autoUpdateCurrencyExchangeRates.py')
            print(">> autoUpdateCurrencyExchangeRates script added to eg_cron_services Table!")
            # Insert exchange rete api in eg_general_configurations_data
            q = "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES ($1, $2);"
            await connection.execute(q, 'fixer_api_key', api_key)
            print(">> Api key inserted successfully!!!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())