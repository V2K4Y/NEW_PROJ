import os, asyncpg, asyncio, random
from dotenv import load_dotenv
from uuid import uuid4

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
    subscribed_package_ids = [949, 998, 1500, 950, 941, 1272, 2324, 942, 939, 1270, 2323, 940, 957, 996, 1507, 958]
    packages_to_be_subscribed = 13113
    amount = 0
    xda_device = 'sso'
    gateway_type = '-'
    
    async with pool.acquire() as connection:
        q = '''
            SELECT EWC.ID, EWCM.meta_value
            FROM eg_whitelabel_clients AS EWC
            INNER JOIN eg_whitelabel_client_meta AS EWCM ON EWCM.client_id = EWC.ID
            WHERE meta_key = $1
            ORDER BY EWC.ID;
            '''
        db_result_clients = await connection.fetch(q, 'name_brand')

        q = "SELECT ID FROM eg_xda_devices WHERE device_name=$1;"
        xda_device_id = await connection.fetchval(q, xda_device)

        async with connection.transaction():
            for client in db_result_clients:
                print(">>> Checking for client", client['id'], end='\r')
                q = '''
                    SELECT DISTINCT user_id
                    FROM eg_%s_user_id_package_map
                    WHERE package_id = ANY($1::INT[]) AND user_id != ALL($2::INT[]);
                    ''' % client['id']
                db_result_exam_subscription = await connection.fetch(q, subscribed_package_ids, [1,2])
                if db_result_exam_subscription:
                    user_package_map_data = []
                    for user in db_result_exam_subscription:
                        txnid = '%s_%s%s' % (client['meta_value'][:2].upper(), uuid4().hex[:9], str(random.randint(0,1000)))
                        # Update transactions table
                        q = '''
                            INSERT INTO eg_%s_payment_transactions
                                (user_id, package_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id)
                            VALUES ($1, $2, $3, $4, $5, $6, $7)
                            RETURNING ID;
                            ''' % client['id']
                        transaction_id = await connection.fetchval(q, user['user_id'], packages_to_be_subscribed, txnid, txnid, gateway_type, amount, xda_device_id)

                        user_package_map_data.append([user['user_id'], packages_to_be_subscribed, transaction_id])

                    if user_package_map_data:
                        q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % client['id']
                        await connection.executemany(q, user_package_map_data)
    
    print("\n>>> Inserted successfully")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())