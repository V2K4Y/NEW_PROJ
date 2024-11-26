import os, dotenv
import asyncpg, asyncio
from tornado import escape

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)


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
    client_id = 5118
    existing_field_name = 'institute_name'

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_value
            FROM eg_whitelabel_client_features
            WHERE client_id = $1 AND meta_key = $2;
            '''
        signup_form_fields = await connection.fetchval(q, client_id, 'signup_form_fields')
        if signup_form_fields:
            signup_form_fields = escape.json_decode(signup_form_fields)
            for idx in range(len(signup_form_fields)):
                if signup_form_fields[idx][0] == existing_field_name:
                    signup_form_fields[idx][0] = 'school_college_name'
                    break
            async with connection.transaction():
                q = '''
                    UPDATE eg_whitelabel_client_features
                    SET meta_value = $1
                    WHERE client_id = $2 AND meta_key = $3;
                    '''
                await connection.execute(q, escape.json_encode(signup_form_fields), client_id, 'signup_form_fields')
                print('Updated signup cutomized field key value with school_college_name for institute field.')

    print("Script executed successfuly to update custom sighnup field name.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())