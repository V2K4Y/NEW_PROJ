import os, json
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

    user = {
        'user_name': 'Admin2',
        'user_email': 'admin2@testseries.com',
        'user_pass': 'EduGorilla@123',
        'user_phone': '1234567895',
        'access_level': 5
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_cached_data_per_portal
                SET key_value = $2
                WHERE key_name = $1 AND origin_wl_id = $3
                '''
            await connection.execute(q, 'additional_admin_user', json.dumps(user), 1)


    async with pool.acquire() as connection:
        # fetch all origin_wl_id
        q = "SELECT id FROM eg_whitelabel_clients;"
        db_result_origin_wl_id = await connection.fetch(q)
        # fetch additional default admin details
        q = 'SELECT key_value FROM eg_cached_data_per_portal WHERE key_name = $1 AND origin_wl_id = $2;' 
        db_result_additional_admin_user = await connection.fetchval(q, 'additional_admin_user', 1)
        user = json.loads(db_result_additional_admin_user)
        
        async with connection.transaction():
            for client_id in db_result_origin_wl_id :
                # update email for every client
                q = "UPDATE eg_%s_users SET user_email = $1 WHERE user_email = $2" % client_id['id']
                await connection.execute(q, user['user_email'], 'admin2@edugorilla.com')


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
