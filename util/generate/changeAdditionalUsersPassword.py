import os
import asyncpg, asyncio
from dotenv import load_dotenv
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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    target_user_email = input('Please enter target additional user email-id:')
    new_password = input('Please enter new password:')

    async with pool.acquire() as connection:
        # fetch all origin_wl_id
        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'additional_users';"
        additional_users = await connection.fetchval(q)

    additional_users = escape.json_decode(additional_users)
    target_user_email_exists = False
    for additional_user in additional_users:
        if additional_user['user_email'] != target_user_email:
            continue
        target_user_email_exists = True
        additional_user['user_pass'] = new_password
    additional_users = escape.json_encode(additional_users)

    if not target_user_email_exists:
        print('Invalid email id')
        return

    async with pool.acquire() as connection:
        # fetch all origin_wl_id
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_origin_wl_id = await connection.fetch(q)
        async with connection.transaction():
            q = '''
                UPDATE eg_general_configurations_data
                SET meta_value = $1
                WHERE meta_key = $2;
                '''
            await connection.execute(q, additional_users, 'additional_users')
        
            for client_id in db_result_origin_wl_id:
                print('Updaing password for client id', client_id['id'])
                # update password for every client
                q = "UPDATE eg_%s_users SET user_pass = $1 WHERE user_email = $2 RETURNING ID;" % client_id['id']
                user_id = await connection.fetchval(q, hash_pass(new_password), target_user_email)

                # Delete any pre-existing token for that user for every client
                q = "DELETE FROM eg_%s_login_session WHERE user_id = $1;" % client_id['id']
                await connection.execute(q, user_id)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
