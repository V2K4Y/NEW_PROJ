import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime
dotenv_path = os.path.join('../..', '.env')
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = '''
            SELECT id 
            FROM eg_whitelabel_clients;
            '''
        total_client_id =await connection.fetch(q)
        
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
        additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]

        async with connection.transaction():
            for origin_wl_id in total_client_id:
                q = '''
                    SELECT COUNT(1) AS total_users 
                    FROM eg_%s_users 
                    WHERE NOT user_email = ANY($1::TEXT[]);
                    ''' % origin_wl_id['id']
                total_users = await connection.fetchval(q, additional_users)

                q = '''
                    INSERT INTO eg_cached_data_per_portal (origin_wl_id, key_name, key_value, last_update_date)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (origin_wl_id, key_name)
                    DO NOTHING;
                    '''
                await connection.execute(q, origin_wl_id['id'], "total_users_count", str(total_users), datetime.utcnow())
        
    print("Key is added for clients")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())