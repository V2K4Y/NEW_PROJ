import os, asyncpg, asyncio, aiohttp, base64
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'port': os.getenv('DB_PORT'),
    'database': os.getenv('DB_NAME')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
        
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT client_id
                FROM eg_whitelabel_client_features
                WHERE meta_key = $1;
                '''
            db_result_custom_razorpay_clients = await connection.fetch(q, 'ft_custom_razorpay')
            for client_data in db_result_custom_razorpay_clients:
                q = '''
                    SELECT amount, ID, gateway_txnid
                    FROM eg_%s_payment_transactions
                    WHERE client_earning_relationship_id IS NULL AND client_earning IS NULL AND gateway_type = $1;
                    ''' % client_data['client_id']
                transaction_details = await connection.fetch(q, 'razor')

                transactions_list = []
                for transaction_data in transaction_details:
                    # API reference : https://razorpay.com/docs/api/payments/fetch-payments-orders
                    razor_pay_url = "https://%s/v1/orders/%s/payments" % (os.getenv('RAZORPAY_API_DOMAIN'), transaction_data['gateway_txnid'])
                    auth = "%s:%s" % (os.getenv('RAZORPAY_API_KEY'), os.getenv('RAZORPAY_API_SECRET'))
                    headers = {
                        'Content-type': 'application/json',
                        'Authorization': 'Basic %s' % base64.b64encode(auth.encode()).decode()
                    }
                    # Add transaction data to the transaction list for payments made by clients custom Razorpay gateway.
                    async with aiohttp.ClientSession() as session:
                        res = await session.get(razor_pay_url, headers=headers)
                        if res:
                            response_data = await res.json()
                            if "count" in response_data and response_data['count'] == 0:       # Transaction count will be zero for custom razor pay
                                transactions_list.append([transaction_data['amount'], transaction_data['id']])
                if transactions_list:
                    q = '''
                        UPDATE eg_%s_payment_transactions
                        SET client_earning = $1
                        WHERE ID = $2;
                        ''' % client_data['client_id']
                    await connection.executemany(q, transactions_list)
                    print("Client (ID: %s) client_earning (transaction count: %s) has been updated successfully." % (client_data['client_id'], len(transactions_list)))

    print(">>> The clients with custom razorpay payment transaction client_earning have been updated with correct amount successfully.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
