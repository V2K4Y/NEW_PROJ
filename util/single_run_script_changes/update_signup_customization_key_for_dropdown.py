# This script is to update the customization data of a client as he also affiliating with other institutes but the created for institutes is not supported by us.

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
 

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    client_id = 3644
    async with pool.acquire() as connection:
        q = 'SELECT meta_value FROM eg_whitelabel_client_features where meta_key = $1 AND client_id = $2;'
        customization_data = escape.json_decode(await connection.fetchval(q, 'signup_form_fields', client_id))
        
        for fields in customization_data:
            if fields[0] == 'institute_':
                fields[0] = 'school_college_name'

        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_features
                SET meta_value = $1
                WHERE meta_key = $2;
                '''
            await connection.execute(q, escape.json_encode(customization_data), 'signup_form_fields')

    print(">>> Updated successfully")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())