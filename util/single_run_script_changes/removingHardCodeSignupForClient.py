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
    signup_keys_config = {
        # examkendra.com
        2589 : {
            'signup_custom_field_ds' : [
                ['city', 'City', 'text', True],
                ['school_college_name', 'Institute Name', 'dropdown', True, ["Rajasthan banking classes HMH", "Gurukripa Banking Classes HMO", "JB Classes Sriganganagar", "Dhingra Classes Raisinghnagar", "Bhatia Ashram Suratgarh", "Chanakya Classes Hanumangarh", "Bewal Classes Jaipur", "Pathshala Classes Jaipur", "Saraswati Classes Hanumangarh", "option_other_as_text_field"]],
            ],
        }
    }

    signup_form_fields = [
        ["full_name","Full Name","text",True],
        ["email","Email address","text",True],
        ["phone","Phone Number","text",True],
        ["password","Password","text",True],
    ]

    signup_data_list = [[2589, 'signup_form_fields', escape.json_encode([*signup_form_fields, *signup_keys_config[2589]['signup_custom_field_ds']])], [2589, 'ft_allow_signup_customisation', '1']]
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value)
                VALUES ($1, $2, $3)
                ON CONFLICT (client_id, meta_key) DO UPDATE SET meta_value = $3;
                '''
            await connection.executemany(q, signup_data_list)

    print("All data related to existing Signup customisation is inserted in DB.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())