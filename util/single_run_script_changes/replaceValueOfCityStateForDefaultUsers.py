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
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_wl_clients_ids = await connection.fetch(q)

        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users = await connection.fetchval(q, 'additional_users')
        additional_users = [_['user_email'] for _ in escape.json_decode(additional_users)]
        
        print("State and City Data Upadetd for :")
        for client in db_result_wl_clients_ids:
            q = '''
                SELECT ID 
                FROM eg_%s_users 
                WHERE user_email = ANY($1::TEXT[]);
                ''' % client['id']
            db_result_default_users_ids = await connection.fetch(q, additional_users)

            default_users_upadted_data_list = [[_['id'], '', 'state', 'city'] for _ in db_result_default_users_ids]
            async with connection.transaction():
                q = '''
                    UPDATE eg_%s_usermeta
                    SET meta_value = $2
                    WHERE user_id = $1 AND (meta_key = $3 OR meta_key = $4);
                    ''' % client['id']
                await connection.executemany(q, default_users_upadted_data_list)
            print("Client Id : ", client['id'])
    print('Data updated sucessfully for all clients')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
