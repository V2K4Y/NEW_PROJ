import os, random
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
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

    gateway_type = '-'
    amount = 0
    xda_device_id = 2
    package_id = 1164       # 1 year PT_6 type package

    async with pool.acquire() as connection:
        q = 'SELECT meta_value FROM eg_general_configurations_data where meta_key = $1;'
        additional_users = await connection.fetchval(q, 'additional_users')
        additional_users = escape.json_decode(additional_users)

        # fetch all origin_wl_id
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_origin_wl_ids = await connection.fetch(q)

        # Allot the package.
        async with connection.transaction():
            for row in db_result_origin_wl_ids:
                print('Activating package for wl_id', row['id'])
                for additional_user in additional_users:
                    if not additional_user.get('allow_to_activate_all_tests'):
                        continue

                    print('>>> Checking for user email', additional_user['user_email'])
                    q = "SELECT ID FROM eg_%s_users WHERE user_email = $1;" % row['id']
                    user_id = await connection.fetchval(q, additional_user['user_email'])
                    if not user_id:
                        print("  | User Not Found")
                        continue

                    q = '''
                        SELECT ID FROM eg_%s_payment_transactions WHERE user_id = $1 AND package_id = $2;
                        ''' % row['id']
                    alloted_package = await connection.fetchval(q, user_id, package_id)
                    if alloted_package:
                        print("  | User has already been allotted all test package!")
                        continue

                    print('  | Activating for user email', additional_user['user_email'])
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    brand_name = await connection.fetchval(q, row['id'], 'name_brand')
                    brand_prefix = 'EG'
                    if brand_name and row['id'] != int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
                        brand_prefix = brand_name[0:2].upper()
                    q = '''
                        INSERT INTO eg_%s_payment_transactions
                            (user_id, package_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7)
                        RETURNING ID;
                        ''' % row['id']
                    txnid = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))
                    transaction_id = await connection.fetchval(q, user_id, package_id, txnid, txnid, gateway_type, amount, xda_device_id)

                    q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % row['id']
                    await connection.execute(q, user_id, package_id, transaction_id)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
