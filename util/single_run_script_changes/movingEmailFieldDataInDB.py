import os
from dotenv import load_dotenv
import asyncpg, asyncio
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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    signup_form_fields = [
        ["full_name","Full Name","text",True],
        ["email","Email address","text",False],
        ["phone","Phone Number","text",True],
        ["password","Password","text",True],
    ]
    client_ids = [846, 886, 997, 1184, 1645, 1739, 1770, 2040]
    async with pool.acquire() as connection:
            for client_id in client_ids:
                q = '''
                    SELECT meta_value FROM eg_whitelabel_client_features
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                signup_customisation_enabled = await connection.fetchval(q, 'signup_form_fields', client_id)

                if signup_customisation_enabled:
                     signup_form_fields = escape.json_decode(signup_customisation_enabled)
                     signup_form_fields[1][3] = False
                
                signup_config_data = [[client_id, 'signup_form_fields', escape.json_encode(signup_form_fields)], [client_id, 'ft_allow_signup_customisation', '1']]
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT (client_id, meta_key) DO UPDATE SET meta_value = $3;
                        '''
                    await connection.executemany(q, signup_config_data)

    print("All data related to existing Signup customisation for email field is inserted in DB.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())