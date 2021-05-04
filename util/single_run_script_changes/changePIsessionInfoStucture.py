import os, json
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

    async with pool.acquire() as connection:
        q = "SELECT ID, extra_order_data FROM eg_1_payment_transactions WHERE extra_order_data IS NOT NULL ORDER BY ID DESC;"
        db_Result_extra_order_data = await connection.fetch(q)


    modified_extra_order_data = list()

    for data_db_result in db_Result_extra_order_data:
        data = escape.json_decode(data_db_result['extra_order_data'])
        
        #to check where pi_session_info is available 
        if 'pi_session_info' not in data:
            continue
        pi_info = data['pi_session_info']

        for key in pi_info :
            previous_pi_info = data['pi_session_info'][key]
            if 'booking_date' not in previous_pi_info :
                data['pi_session_info'][key] = dict()
                data['pi_session_info'][key]['booking_date'] = previous_pi_info

                modified_extra_order_data.append([data_db_result['id'], escape.json_encode(data)])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_1_payment_transactions
                SET extra_order_data = $2
                WHERE ID = $1;
                ''' 
            await connection.executemany(q, modified_extra_order_data)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())