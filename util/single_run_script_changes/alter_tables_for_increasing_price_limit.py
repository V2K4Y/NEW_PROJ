import os
from dotenv import load_dotenv
import asyncpg, asyncio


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
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        all_clients = await connection.fetch(q)
        async with connection.transaction():
            # Altering table eg_live_class_courses
            q = '''
                ALTER TABLE eg_live_class_courses
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2), 
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)

            # Altering table eg_coupon_group_payment_temp_session
            q = "ALTER TABLE eg_coupon_group_payment_temp_session ALTER COLUMN amount SET DATA TYPE NUMERIC(8, 2);"
            await connection.execute(q)

            # Altering table eg_coupon_group_payments
            q = "ALTER TABLE eg_coupon_group_payments ALTER COLUMN amount SET DATA TYPE NUMERIC(8, 2);"
            await connection.execute(q)

            # Altering table eg_school_fees
            q = '''
                ALTER TABLE eg_school_fees
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2), 
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)
            
            # Altering table eg_video_courses
            q = '''
                ALTER TABLE eg_video_courses
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2), 
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)
            
            # Altering table eg_ebook_courses
            q = '''
                ALTER TABLE eg_ebook_courses
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2), 
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)
            
            # Altering table eg_personal_interview_packages
            q = '''
                ALTER TABLE eg_personal_interview_packages
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)

            # Altering table eg_apple_inapp_purchase_products
            q = "ALTER TABLE eg_apple_inapp_purchase_products ALTER COLUMN price SET DATA TYPE NUMERIC(8, 2);"
            await connection.execute(q)

            # Altering table eg_exam_packages
            q = '''
                ALTER TABLE eg_exam_packages
                    ALTER COLUMN price SET DATA TYPE NUMERIC(8, 2), 
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)
            
            # Altering table eg_android_app_exam_packages.
            q = "ALTER TABLE eg_android_app_exam_packages ALTER COLUMN price SET DATA TYPE NUMERIC(8, 2);"
            await connection.execute(q)

            # Altering table all_wl_clients_transactions
            q = '''
                ALTER TABLE all_wl_client_payment_transactions
                    ALTER COLUMN sale_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN client_earning SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN edugorilla_earning SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN unaccounted_sales SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN ts_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN pi_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN book_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN vdco_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN ebco_amount SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN lcco_amount SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)

            # Altering table eg_book_details
            q = '''
                ALTER TABLE eg_book_details
                    ALTER COLUMN orig_price SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN curr_price SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN orig_price_hard_cover SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN curr_price_hard_cover SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN orig_price_ebook SET DATA TYPE NUMERIC(8, 2),
                    ALTER COLUMN curr_price_ebook SET DATA TYPE NUMERIC(8, 2);
                '''
            await connection.execute(q)

            for client in all_clients:
                print(">>>> Updating for client", client['id'])
                # Altering table eg_coupons
                q = '''
                    ALTER TABLE eg_%s_coupons
                        ALTER COLUMN coupon_price SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN max_discount SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN min_cart_value SET DATA TYPE NUMERIC(8, 2);
                    ''' % client['id']
                await connection.execute(q)

                # Altering table eg_exam_package_wl_client
                q = '''
                    ALTER TABLE eg_%s_exam_package_wl_client
                        ALTER COLUMN pack_orig_price SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN pack_curr_price SET DATA TYPE NUMERIC(8, 2);
                    ''' % client['id']
                await connection.execute(q)

                # Altering table eg_payment_temp_session
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                        ALTER COLUMN amount SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN client_earning SET DATA TYPE NUMERIC(8, 2);
                    ''' % client['id']
                await connection.execute(q)

                # Altering table eg_payment_transactions
                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                        ALTER COLUMN amount SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN amount_received_in_inr SET DATA TYPE NUMERIC(8, 2),
                        ALTER COLUMN client_earning SET DATA TYPE NUMERIC(8, 2);
                    ''' % client['id']
                await connection.execute(q)

                # Altering table eg_offline_payment_session.
                q = "ALTER TABLE eg_%s_offline_payment_session ALTER COLUMN amount SET DATA TYPE NUMERIC(8, 2);" % client['id']
                await connection.execute(q)

    print(">>>> Columns updated successfully")   

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())