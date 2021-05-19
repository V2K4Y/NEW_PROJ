import os, json
from dotenv import load_dotenv
import asyncpg, asyncio
from hashlib import sha256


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


def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # fetch all origin_wl_id
        q = "SELECT id FROM eg_whitelabel_clients;"
        db_result_origin_wl_id = await connection.fetch(q)
        # fetch xda_device_id
        q = 'SELECT ID FROM eg_xda_devices WHERE device_name=$1;'
        xda_device_id = await connection.fetchval(q, 'web_desktop')
        # fetch additional default admin details
        q = 'SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = $1;' 
        db_result_additional_admin_user = await connection.fetchval(q, 'additional_admin_user')
        user = json.loads(db_result_additional_admin_user)
        
        async with connection.transaction():
            for client_id in db_result_origin_wl_id :
            # add user for every client
                q = "INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;" % client_id['id']
                uid = await connection.fetchval(q, user['user_name'], user['user_email'], hash_pass(user['user_pass']), user['user_phone'], user['access_level'], xda_device_id, None)
                q = '''
                    INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
                    VALUES ($1, 'city', '_ _ _'),
                            ($1, 'state', '_ _ _'),
                            ($1, 'qualification', '_ _ _'),
                            ($1, 'coi', '[]'),
                            ($1, 'profile_pic', '');
                    ''' % client_id['id']
                await connection.execute(q, uid)
                print('Admin Email   :', user['user_email'])
                print('Admin Password:', user['user_pass'])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
