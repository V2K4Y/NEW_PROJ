import os
from dotenv import load_dotenv
import asyncpg, asyncio
from hashlib import sha256
from tornado.web import escape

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

# function for create new user
async def createUser(connection, user, xda_device_id, eg_hosttable_prefix):
    q = '''
        SELECT count(1) FROM eg_%s_users
        WHERE user_email = $1 OR user_phone = $2
        '''% eg_hosttable_prefix
    user_exists = await connection.fetchval(q, user['user_email'], user['user_phone'])
    if not user_exists:
        q = '''
            INSERT INTO eg_%s_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING ID;
            ''' % eg_hosttable_prefix
        uid = await connection.fetchval(q, user['user_name'], user['user_email'], hash_pass(user['user_pass']), user['user_phone'], user['access_level'], xda_device_id, None)
        q = '''
            INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
            VALUES ($1, 'city', '_ _ _'),
                    ($1, 'state', '_ _ _'),
                    ($1, 'qualification', '_ _ _'),
                    ($1, 'coi', '[]'),
                    ($1, 'profile_pic', '');
            ''' % eg_hosttable_prefix
        await connection.execute(q, uid)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    additional_users = [
        {
            'user_name': 'Admin2',
            'user_email': 'admin2@testseries.com',
            'user_pass': 'EduGorilla@123',
            'user_phone': '1234567897',
            'access_level': 5
        },
        {
            'user_name': 'Android Demo Support',
            'user_email': 'androiddemosupport@testseries.com',
            'user_pass': 'Dem0support',
            'user_phone': '1234567896',
            'access_level': 9
        }
    ]
    async with pool.acquire() as connection:
        # fetch all origin_wl_id
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_origin_wl_ids = await connection.fetch(q)
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                VALUES($1, $2);
                '''
            await connection.execute(q, 'additional_users', escape.json_encode(additional_users))
            q = '''
                DELETE FROM eg_cached_data_per_portal WHERE key_name = $1;
                '''
            await connection.execute(q, 'additional_admin_user')
            q = 'SELECT ID FROM eg_xda_devices WHERE device_name = $1;'
            xda_device_id = await connection.fetchval(q, 'web_desktop')
            for row in db_result_origin_wl_ids:
                print('Creating useres for wl_id', row['id'])
                for additional_user in additional_users:
                    await createUser(connection, additional_user, xda_device_id, row['id'])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
