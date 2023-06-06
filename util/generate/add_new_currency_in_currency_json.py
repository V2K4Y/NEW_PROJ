import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
from hashlib import sha256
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
    '''
    Add currency in the following format.
    Provide all the keys mentioned below as shown in the example below.
    Also provide the current exchange rate for first time after that it will be updated everyday with the help of cron -> util\auto_update\autoUpdateCurrencyExchangeRates.py
    Example :-
    new_currency_json = {
        "4" : {
            "symbol" : "د.إ",
            "code" : "AED",
            "name" : "United Arab Emirates Dirham",
            "exchange_rate" : 22.5
        }
    }
    '''
    new_currency_json = {
        "5" : {
            "exchange_rate": 102.48, 
            "code": "GBP", 
            "name": "British pound sterling", 
            "symbol": "£"
            }
    }
    if not new_currency_json:
        print("Please provide new currency to update")
        return

    async with pool.acquire() as connection:
        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
        db_result_supported_currency = await connection.fetchval(q, 'supported_currency_mapping')
        supported_currency_json = escape.json_decode(db_result_supported_currency)
        supported_currency_json.update(new_currency_json)
        
        async with connection.transaction():
            q = '''
               INSERT INTO eg_general_configurations_data
               (meta_key, meta_value)
               VALUES($1, $2)
               ON CONFLICT(meta_key) DO UPDATE SET meta_value = $2;
               '''
            await connection.execute(q, 'supported_currency_mapping', escape.json_encode(supported_currency_json))
        print("New currencies added successfully!!!")
           
if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
