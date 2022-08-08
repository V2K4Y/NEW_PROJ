import os, random
from dotenv import load_dotenv
import asyncpg,  asyncio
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def getRandomPassword():
    pwd = "%s%s" % (random.randint(1000, 9999), random.randint(1000, 9999))
    return hash_pass(pwd)[:10]

def hash_pass(x):
    return sha256(x.encode()).hexdigest()[:32]

# function for create new user
async def createUser(connection, user, xda_device_id) :
    q = "INSERT INTO eg_1_users (user_name, user_email, user_pass, user_phone, access_level, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID;"
    uid = await connection.fetchval(q, user['user_name'], user['user_email'], hash_pass(user['user_pass']), user['user_phone'], user['access_level'], xda_device_id, None)
    q = '''
        INSERT INTO eg_1_usermeta (user_id, meta_key, meta_value)
        VALUES ($1, 'city', '_ _ _'),
                ($1, 'state', '_ _ _'),
                ($1, 'qualification', '_ _ _'),
                ($1, 'coi', '[]'),
                ($1, 'profile_pic', '');
        '''
    await connection.execute(q, uid)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    user = {
        'user_name': 'Admin',
        'user_email': 'autoupdatescriptuser1@testseries.com',
        'user_pass': getRandomPassword(),
        'user_phone': '1234081296',
        'access_level': 4
    }
    async with pool.acquire() as connection:
        q = 'SELECT ID FROM eg_xda_devices WHERE device_name=$1;'
        xda_device_id = await connection.fetchval(q, 'web_desktop')
        async with connection.transaction():
            await createUser(connection, user, xda_device_id)
            q = '''
                INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                VALUES($1, $2);
                '''
            await connection.execute(q, 'additional_user_auto_update_script', escape.json_encode(user))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
