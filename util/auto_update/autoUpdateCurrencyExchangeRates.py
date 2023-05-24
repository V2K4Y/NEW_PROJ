from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
import os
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

async def getCurrencyExchangeRate(connection, api_key, supported_currency_json):
    supported_currency_codes = ','.join([supported_currency_json[_]['code'] for _ in supported_currency_json])
    # Here we are taking latest currency exhchange rates by using below API from fixer.io, see full documentation here - https://fixer.io/documentation.
    # This API takes the base currency and list of other currency codes in the form comma separated string.
    # The provided response contains the values of other currencies in terms of one unit of the base currency code.
    url = 'https://api.apilayer.com/fixer/latest?apikey=%s&symbols=%s&base=INR' % (api_key, supported_currency_codes)
    async with aiohttp.ClientSession() as session:
        res = await session.get(url)
        if res:
            response_json = await res.json()
            if 'success' in response_json:
                for currency in supported_currency_json:
                    supported_currency_json[currency]['exchange_rate'] = round(1/response_json['rates'][supported_currency_json[currency]['code']], 3)
                async with connection.transaction():
                    q = '''
                        UPDATE eg_general_configurations_data
                        SET meta_value = $1
                        WHERE meta_key = $2;
                        '''
                    await connection.execute(q, escape.json_encode(supported_currency_json), 'supported_currency_mapping')
                print("Currency exchange rate updated successfully!!!")
                return True
            else:
                print("Some error occured !!!")
                return False
        else:
            print("Some error occured !!!")
            return False

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    general_configurations_key = ['supported_currency_mapping', 'fixer_api_key']

    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_cron_services WHERE script_name = $1;'
        CRON_ID = await connection.fetchval(q, 'autoUpdateCurrencyExchangeRates.py')
        if not CRON_ID:
            print(">> This Script is not registered in eg_cron_services table")
            return
        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_general_configurations = await connection.fetch(q, general_configurations_key)
        general_configurations_data = {row['meta_key'] : row['meta_value'] for row in db_result_general_configurations} 
        if 'supported_currency_mapping' in general_configurations_data:
            supported_currency_json = escape.json_decode(general_configurations_data['supported_currency_mapping'])
        if 'fixer_api_key' in general_configurations_data:
            currency_updated = await getCurrencyExchangeRate(connection, general_configurations_data['fixer_api_key'], supported_currency_json)
            if currency_updated == False:
                await getCurrencyExchangeRate(connection, general_configurations_data['fixer_api_key'], supported_currency_json)
        else:
            print(">>> API key not found, please provide the API key.")
        
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id) VALUES ($1);"
            await connection.execute(q, CRON_ID)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
