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
    unused_packages_id = 12381

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_clients = await connection.fetch(q)
        async with connection.transaction():
            for client in db_result_clients:
                q = '''
                    DELETE FROM eg_%s_user_id_package_map
                    WHERE package_id = $1;
                    ''' % client['id']
                await connection.execute(q, unused_packages_id)

                q = '''
                    DELETE FROM eg_%s_payment_transactions
                    WHERE package_id = $1
                    RETURNING ID;
                    ''' % client['id']
                payment_id = await connection.fetchval(q, unused_packages_id)
                if payment_id:
                    raise Exception("Package already purchased.")

                q = '''
                    DELETE FROM eg_%s_payment_temp_session
                    WHERE package_id = $1;
                    ''' % client['id']
                await connection.execute(q, unused_packages_id)
                
                q = '''
                    DELETE FROM eg_%s_offline_payment_session
                    WHERE package_id = $1;
                    ''' % client['id']
                await connection.execute(q, unused_packages_id)
                
                q = '''
                    DELETE FROM eg_%s_exam_package_wl_client
                    WHERE ID = $1;
                    ''' % client['id']
                await connection.execute(q, unused_packages_id)

                print("Package deleted for the client %s" % client['id'])

            q = '''
                DELETE FROM eg_l3_id_package_map
                WHERE package_id = $1;
                '''
            await connection.execute(q, unused_packages_id)
            
            q = '''
                DELETE FROM eg_coupongroup_package_map
                WHERE package_id = $1;
                '''
            await connection.execute(q, unused_packages_id)

            q = '''
                DELETE FROM eg_examid_package_map_theoretical
                WHERE package_id = $1;
                '''
            await connection.execute(q, unused_packages_id)
            
            q = '''
                DELETE FROM eg_android_app_exam_packages
                WHERE package_id = $1;
                '''
            await connection.execute(q, str(unused_packages_id))

            q = '''
                DELETE FROM eg_exam_packages
                WHERE ID = $1;
                '''
            await connection.execute(q, unused_packages_id)
            

    print("Packages deleted successfully.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())