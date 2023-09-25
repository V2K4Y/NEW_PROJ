import os, asyncpg, asyncio, jwt, aiohttp
from dotenv import load_dotenv
from tornado.web import escape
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

AUTH_COLUMNS_LIST = []

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    def hash_pass(x):
        return sha256(x.encode()).hexdigest()[:32]
    
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients;"
        db_result_client_ids = await connection.fetch(q)

        q = 'SELECT ID FROM eg_xda_devices WHERE device_name=$1;'
        xda_device_id = await connection.fetchval(q, 'web_desktop')

        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
        additional_users_email_mapping = {_['user_email'] : [_['user_name'], hash_pass(_['user_pass']), _['user_email'], _['user_phone'], _['access_level'], xda_device_id] for _ in escape.json_decode(additional_users_data)}
        additional_users_email_list = [_['user_email'] for _ in escape.json_decode(additional_users_data)]
      
        for client in db_result_client_ids:
            q = '''
                SELECT user_email FROM eg_%s_users
                WHERE user_email = ANY($1::TEXT[]);
                ''' % client['id']
            db_result_user_emails = await connection.fetch(q, additional_users_email_list)
            clients_additional_user_emails_list = [row['user_email'] for row in db_result_user_emails]

            if len(clients_additional_user_emails_list) < len(additional_users_email_list):
                users_list = []
                for additional_user_email in additional_users_email_mapping:
                    if  additional_user_email not in clients_additional_user_emails_list:
                        users_list.append(additional_users_email_mapping[additional_user_email])
                
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_%s_users (user_name, user_pass, user_email, user_phone, access_level, xda_device_id)
                        VALUES ($1, $2, $3, $4, $5, $6)
                        ''' % client['id']
                    await connection.executemany(q, users_list)
    
    print(">> Additional users added")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())