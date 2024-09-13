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


async def getPaidOrderIds(API_KEY, API_SECRET, start_date, end_date, choose_qr_payments=False):
    # Convert dates to timestamps
    start_timestamp = int(datetime.strptime(start_date, '%Y-%m-%d').timestamp())
    end_timestamp = int(datetime.strptime(end_date, '%Y-%m-%d').replace(hour=23, minute=59, second=59).timestamp())

    # Razorpay API endpoint for fetching payments
    if choose_qr_payments:
        url = 'https://api.razorpay.com/v1/payments/qr_codes'
    else:
        url = 'https://api.razorpay.com/v1/orders'

    # Parameters for the date range
    params = {
        'from': start_timestamp,
        'to': end_timestamp,
        'count': 100,  # Maximum number of results per page (Razorpay might have a limit, like 100)
        'skip': 0      # Start at the first record
    }

    razorpay_paid_order_ids_details = dict()
    while True:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, auth=aiohttp.BasicAuth(API_KEY, API_SECRET), params=params) as response:
                payments = await response.json()
                if payments['items']:
                    for item in payments['items']:
                        if choose_qr_payments:
                            if item['close_reason'] == 'paid':
                                razorpay_paid_order_ids_details[item['id']] = item
                        else:
                            if item['status'] == 'paid':
                                razorpay_paid_order_ids_details[item['id']] = item

                    # Check if there are more payments to fetch
                    if len(payments['items']) < params['count']:
                        break  # No more payments to fetch, exit loop
                    # Increment skip to get the next set of results
                    params['skip'] += params['count']
                else:
                    break  # No payments found, exit loop

    return razorpay_paid_order_ids_details


async def main(do_for_psa = False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Razorpay API key and secret
    if do_for_psa:
        psa_razorpay_creds = {'razor_pay_credentials_psa_key': None, 'razor_pay_credentials_psa_secret': None}
        async with pool.acquire() as connection:
            q = "SELECT meta_key, meta_value FROM eg_general_configurations_data WHERE meta_key = ANY($1::TEXT[]);"
            db_result = await connection.fetch(q, psa_razorpay_creds.keys())
            psa_razorpay_creds = {_['meta_key']: _['meta_value'] for _ in db_result}
        API_KEY = psa_razorpay_creds['razor_pay_credentials_psa_key']
        API_SECRET = psa_razorpay_creds['razor_pay_credentials_psa_secret']
        WEB_HOOK_SECRET = os.getenv('RAZORPAY_WEBHOOK_SECRET')
    else:
        API_KEY = os.getenv('RAZORPAY_API_KEY')
        API_SECRET = os.getenv('RAZORPAY_API_SECRET')
        WEB_HOOK_SECRET = os.getenv('RAZORPAY_WEBHOOK_SECRET')

    # Getting paid order ids details from Razorpay between the given payment done dates
    print(">> Getting paid ids...")
    start_date = '2024-09-04'
    end_date = '2024-09-11'
    razorpay_paid_order_ids_details = await getPaidOrderIds(API_KEY, API_SECRET, start_date, end_date)

    # Get temp paid IDs which are not paid
    paid_ids_in_temp_session = []
    async with pool.acquire() as connection:
        if do_for_psa:
            # Razorpay doesn't create order IDs for QR based payments. Hence we need to get those as well by doing API call.
            razorpay_qr_order_ids_details = await getPaidOrderIds(API_KEY, API_SECRET, start_date, end_date, True)
            razorpay_paid_order_ids_details.update(razorpay_qr_order_ids_details)

            pending_txn_id_order_id_mappping = {
                value['notes']['txn_id']: value['id']
                for value in razorpay_paid_order_ids_details.values()
                if isinstance(value['notes'], dict) and value['notes'].get('txn_id')
            }
            q = "SELECT txn_id FROM eg_client_post_sales_transactions WHERE txn_id = ANY($1::TEXT[]) AND gateway_id IS NULL;"
            db_result_pending_payments = await connection.fetch(q, pending_txn_id_order_id_mappping.keys())
            paid_ids_in_temp_session.extend([pending_txn_id_order_id_mappping[_['txn_id']] for _ in db_result_pending_payments])
        else:
            q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
            db_result_clients = await connection.fetch(q)
            for db_row_client in db_result_clients:
                print(">>> Checking for client: ", db_row_client['id'])
                q = "SELECT gateway_txnid FROM eg_%s_payment_temp_session WHERE gateway_txnid = ANY($1::TEXT[]);" % db_row_client['id']
                db_result_pending_payments = await connection.fetch(q, razorpay_paid_order_ids_details.keys())
                paid_ids_in_temp_session.extend([_['gateway_txnid'] for _ in db_result_pending_payments])

    print('>> Pending payments:', len(paid_ids_in_temp_session))
    for gateway_txnid in paid_ids_in_temp_session:
        print('  | Approving temp transaction:', gateway_txnid)
        if do_for_psa:
            if razorpay_paid_order_ids_details[gateway_txnid].get('type') == 'upi_qr':
                # In this case as we are sure that payment was made by QR, we create payload as per "qr_code" method only.
                data = {
                    'event': 'qr_code.credited',
                    'payload': {
                        'qr_code': {
                            'entity': {
                                'id': gateway_txnid,
                                'payments_amount_received': razorpay_paid_order_ids_details[gateway_txnid]['payments_amount_received'],
                                'notes': razorpay_paid_order_ids_details[gateway_txnid]['notes']
                            }
                        }
                    },
                }
            else:
                # To prevent additonal API call to Razorpay we are assuming that all non-QR based payment was made by "payment_link" method only.
                data = {
                    'event': 'payment_link.paid',
                    'payload': {
                        'payment_link': {
                            'entity': {
                                'id': gateway_txnid,
                                'status': razorpay_paid_order_ids_details[gateway_txnid]['status'],
                                'amount': razorpay_paid_order_ids_details[gateway_txnid]['amount_paid'],
                                'notes': razorpay_paid_order_ids_details[gateway_txnid]['notes']
                            }
                        }
                    },
                }
        else:
            # These are non-psa events which we know are only for "captured" events only
            data = {
                'event': 'captured',
                'payload': {
                    'payment': {
                        'entity': {
                            'order_id': gateway_txnid,
                            'status': 'captured',
                            'amount': razorpay_paid_order_ids_details[gateway_txnid]['amount_paid'],
                            'notes': razorpay_paid_order_ids_details[gateway_txnid]['notes']
                        }
                    }
                }
            }

        razorpay_hash = lambda msg: hmac.new(bytes(WEB_HOOK_SECRET, 'utf-8'), msg, sha256)
        sha = await IOLoop.current().run_in_executor(None, razorpay_hash, escape.json_encode(data).encode('utf-8'))
        headers = {
            'Content-Type': 'application/json',
            'X-Razorpay-Signature': sha.hexdigest()
        }

        web_hook_url = "https://testseries.edugorilla.com/payment/webhook/5c5294562b90a/razor"
        async with aiohttp.ClientSession() as session:
            async with session.post(web_hook_url, json=data, headers=headers) as response:
                resp = await response.json()
                if resp['code'] != 200:
                    raise Exception("Webhook didn't approve the payment")
                else:
                    print('  | Approved by webhook')

    print(">> Payment Ids that approved from payment temp session: ", paid_ids_in_temp_session)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())