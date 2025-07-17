import os, asyncio, asyncpg, aiohttp, hmac
from dotenv import load_dotenv
from tornado import escape
from datetime import datetime
from tornado.ioloop import IOLoop
from hashlib import sha256
from dateutil import tz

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


async def get_razorpay_payments(from_date_ist, razorpay_api_key, razorpay_api_secret):
    create_order_url = 'https://%s:%s@%s/v1/payments' % (razorpay_api_key, razorpay_api_secret, os.getenv('RAZORPAY_API_DOMAIN'))
    # current Unix timestamp
    from_date_utc = int(from_date_ist.astimezone(tz.gettz('UTC')).timestamp())
    to_date_utc = int(datetime.utcnow().replace(tzinfo=tz.gettz('UTC')).timestamp())
    payments, count, skip = [], 100, 0

    while True:
        params = {
            "from": from_date_utc,
            "to": to_date_utc,
            "count": count,
            "skip": skip,
            "status": "captured"
        }
        async with aiohttp.ClientSession() as session:
            resp = await session.get(create_order_url, params=params)
            if resp.status != 200:
                text = await resp.text()
                print("Error:", resp.status, text)
                break
            data = await resp.json()
            items = data.get("items", [])
            if not items:
                break
            payments.extend(items)
            skip += count
        print("Fetched: %s" % len(payments))

    return payments


def log_error(api_url, data, status, error):
    with open("payment_failed_error.log", "a") as f:
        f.write(escape.json_encode({
            "current_time": str(datetime.now()),
            "api_url": api_url,
            "data": data,
            "status": status,
            "error": error
        }) + "\n")


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    from_date_ist = datetime.strptime("01/07/2025", "%d/%m/%Y").replace(tzinfo=tz.gettz('Asia/Kolkata'))
    razorpay_api_key = os.getenv('RAZORPAY_API_KEY')
    razorpay_api_secret = os.getenv('RAZORPAY_API_SECRET')
    gateway_type = 'razor'
    global_user_payment = []

    overall_pending_payment, overall_pending_which_were_approved = 0, 0
    async with pool.acquire() as connection:
        q = "SELECT ID, fqdn  FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients_data = await connection.fetch(q)

        for client in wl_clients_data:
            print("Check and updating pending payments for the client : %s" % client['fqdn'])

            q = '''
                SELECT ARRAY_AGG(gateway_txnid)
                FROM eg_%s_payment_temp_session 
                WHERE gateway_type = $1 AND date_created >= $2;
                ''' % client['id']
            client_order_ids = await connection.fetchval(q, gateway_type, from_date_ist)

            if not client_order_ids:
                continue

            client_order_ids = set(client_order_ids)

            q = '''
                SELECT meta_value
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = $2;
                '''
            razor_pay_credentails = await connection.fetchval(q, client['id'], 'ft_custom_razorpay')

            # Reset to global creds
            user_payments = global_user_payment
            razorpay_api_key = os.getenv('RAZORPAY_API_KEY')
            razorpay_api_secret = os.getenv('RAZORPAY_API_SECRET')

            if razor_pay_credentails:
                razorpay_cred = escape.json_decode(razor_pay_credentails)
                razorpay_api_key = razorpay_cred.get('razorpay_api_key')
                razorpay_api_secret = razorpay_cred.get('razorpay_api_secret')
                if not razorpay_api_key or not razorpay_api_secret:
                    print("clients custom razorpay credentials missing")
                    continue
                user_payments = await get_razorpay_payments(from_date_ist, razorpay_api_key, razorpay_api_secret)

            elif not global_user_payment:
                global_user_payment = await get_razorpay_payments(from_date_ist, razorpay_api_key, razorpay_api_secret)
                user_payments = global_user_payment

            for payment in user_payments:
                # Skip already success payment
                if payment['order_id'] not in client_order_ids:
                    continue
                overall_pending_payment += 1

                print("Processing payment for order_id: %s" % payment['order_id'])
                raw_string = payment['order_id'] + "|" + payment['id']
                razorpay_hash = lambda msg: hmac.new(bytes(razorpay_api_secret, 'utf-8'), msg, sha256)
                sha = await IOLoop.current().run_in_executor(None, razorpay_hash, raw_string.encode('utf-8'))
                generated_signature = sha.hexdigest()
                data = {
                    "gateway_type": "razor",
                    "data": {
                        "order_id": payment['order_id'],
                        "payment_id": payment['id'],
                        "signature": generated_signature
                    }
                }

                headers = {
                    'Content-Type': 'application/json',
                    'User-Agent' : 'Mozilla/5.0',
                    'X-Device-Accept': 'android'
                }
                payment_api_url = client['fqdn'] + '/payment/gateways/razor'
                try:
                    async with aiohttp.ClientSession() as session:
                        resp = await session.post(payment_api_url, json=data, headers=headers)
                        if resp.status != 200:
                            resp_text = await resp.text()
                            log_error(payment_api_url, data, resp.status, resp_text)
                        else:
                            try:
                                resp_json = await resp.json()
                                overall_pending_which_were_approved += 1
                            except Exception as e:
                                resp_json = {"error": "Invalid JSON response", "details": str(e), "status": False}
                            if resp_json.get("status") is not True:
                                log_error(payment_api_url, data, resp_json.get("status"), resp_json)
                except Exception as e:
                    log_error(payment_api_url, data, "exception", str(e))

    print("Total pending payments: %s" % overall_pending_payment)
    print("Total pending payments which were approved: %s" % overall_pending_which_were_approved)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())