import os, random, asyncpg, asyncio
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
    gateway_type  = '-'
    brand_prefix = 'EG'
    xda_device    = 'sso'
    amount        = 0
    coupongroup_id = None
    origin_wl_id = None
    package_id = None
    user_phone_list = None           # Provide List

    if None in [coupongroup_id, origin_wl_id, package_id, user_phone_list]:
        print("Provide mendatory fields")
        return

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value
            FROM eg_whitelabel_client_meta
            WHERE meta_key = 'name_brand' AND client_id = $1;
            '''
        brand_name = await connection.fetchval(q, origin_wl_id)
        brand_prefix = brand_name[0:2].upper()

        q = '''
            SELECT ID, user_phone, user_email
            FROM eg_%s_users
            WHERE user_phone = ANY($1::TEXT[]);
            ''' % origin_wl_id
        db_result_user_id = await connection.fetch(q, user_phone_list)

        q = "SELECT ID FROM eg_xda_devices WHERE device_name = $1;"
        xda_device_id = await connection.fetchval(q, xda_device)

        # Get coupon code for coupon group
        q = '''
            SELECT ID
            FROM eg_%s_coupons
            WHERE coupongroup_id = $1 AND activation_count < total_issueable AND expiry_date > now() AT TIME ZONE 'UTC';
            ''' % origin_wl_id
        db_result_coupon_id = await connection.fetch(q, coupongroup_id)

        if not db_result_coupon_id:
            print("No coupon available to allot")
            return
        else:
            coupon_id_list = [_['id'] for _ in db_result_coupon_id]
            print('%s coupons available to allot' % len(coupon_id_list))

        async with connection.transaction():
            user_package_map_data = []
            allotted_user = []
            for user, coupon_id in zip(db_result_user_id, coupon_id_list):
                txnid = '%s_%s%s' % (brand_prefix, uuid4().hex[:9], str(random.randint(0,1000)))
                # Add record in transactions table
                q = '''
                    INSERT INTO eg_%s_payment_transactions
                        (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, xda_device_id, android_app_package_version_id)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    RETURNING ID;
                    ''' % origin_wl_id
                transaction_id = await connection.fetchval(q, user['id'], package_id, coupon_id, txnid, txnid, gateway_type, amount, xda_device_id, None)

                # Update coupon used count
                q = "UPDATE eg_%s_coupons SET activation_count = activation_count + 1 WHERE ID = $1;" % origin_wl_id
                await connection.execute(q, coupon_id)
                user_package_map_data.append([user[0], package_id, transaction_id])
                allotted_user.append(dict(user))
            
            q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % origin_wl_id
            await connection.executemany(q, user_package_map_data)

        print("Package enabled for users: ", allotted_user)
        print("Coupons left: ", len(coupon_id_list) - len(user_package_map_data))

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())