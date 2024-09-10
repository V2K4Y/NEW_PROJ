import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp, hmac
from datetime import datetime
from hashlib import sha256
from tornado.ioloop import IOLoop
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

async def getPaidOrderIds(API_KEY, API_SECRET, start_date, end_date):
    # Convert dates to timestamps
    start_timestamp = int(datetime.strptime(start_date, '%Y-%m-%d').timestamp())
    end_timestamp = int(datetime.strptime(end_date, '%Y-%m-%d').timestamp())

    # Razorpay API endpoint for fetching payments
    url = 'https://api.razorpay.com/v1/orders'

    # Parameters for the date range
    params = {
        'from': start_timestamp,
        'to': end_timestamp,
        'count': 100,  # Maximum number of results per page (Razorpay might have a limit, like 100)
        'skip': 0      # Start at the first record
    }

    all_paid_order_ids = []
    while True:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, auth=aiohttp.BasicAuth(API_KEY, API_SECRET), params=params) as response:
                payments = await response.json()
                if payments['items']:
                    for item in payments['items']:
                        if item['status'] == 'paid':
                            all_paid_order_ids.append(item['id'])

                    # Check if there are more payments to fetch
                    if len(payments['items']) < params['count']:
                        break  # No more payments to fetch, exit loop
                    # Increment skip to get the next set of results
                    params['skip'] += params['count']
                else:
                    break  # No payments found, exit loop

    return all_paid_order_ids

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Razorpay API key and secret
    API_KEY = os.getenv('RAZORPAY_API_KEY')
    API_SECRET = os.getenv('RAZORPAY_API_SECRET')
    WEB_HOOK_SECRET = os.getenv('RAZORPAY_WEBHOOK_SECRET')

    # Date range for the payments
    start_date = '2024-09-04'
    end_date = '2024-09-10'

    print(">>> Getting paid ids...")
    # Getting paid order ids.
    paid_order_ids = await getPaidOrderIds(API_KEY, API_SECRET, start_date, end_date)
    paid_ids_in_temp_session = []
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        clients = await connection.fetch(q)
        for client in clients:
            print(">>> Checking for client: ", client['id'])
            q = "SELECT amount::FLOAT, gateway_txnid FROM eg_%s_payment_temp_session WHERE gateway_txnid = ANY($1::TEXT[]);" % client['id']
            db_result_payments = await connection.fetch(q, paid_order_ids)
            paid_ids_in_temp_session.extend([_['gateway_txnid'] for _ in db_result_payments])
            for payment in db_result_payments:
                web_hook_url = "https://testseries.edugorilla.com/payment/webhook/5c5294562b90a/razor"
                data = {
                    'payload': {
                        'payment': {
                            'entity': {
                                'status': 'captured',
                                'order_id': payment['gateway_txnid'],
                                'amount': int(payment['amount']) * 100
                            }
                        }
                    },
                    'event': 'captured'
                }
                razorpay_hash = lambda msg: hmac.new(bytes(WEB_HOOK_SECRET, 'utf-8'), msg, sha256)
                sha = await IOLoop.current().run_in_executor(None, razorpay_hash, escape.json_encode(data).encode('utf-8'))
                headers = {
                    'Content-Type': 'application/json',
                    'X-Razorpay-Signature': sha.hexdigest()
                }
                async with aiohttp.ClientSession() as session:
                    async with session.post(web_hook_url, json=data, headers=headers) as response:
                        resp = await response.json()
    print(">>>> Payment Ids that were paid but in payment temp session: ", paid_ids_in_temp_session)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())