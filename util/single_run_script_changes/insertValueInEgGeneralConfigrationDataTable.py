import os
import asyncpg, asyncio
from dotenv import load_dotenv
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
    dropbox_project_everest_folder_refresh_token_config = {
        'app_secret': None,
        'refresh_token': None,
        'app_key': None
    }
    dropbox_project_everest_folder_access_token = ''
    
    if None in dropbox_project_everest_folder_refresh_token_config.values():
        raise Exception("The value should not be blank!")
        
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES ($1, $2);
                '''
            await connection.execute(q, 'dropbox_project_everest_folder_refresh_token_config', escape.json_encode(dropbox_project_everest_folder_refresh_token_config))
            q = '''
                INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES ($1, $2);
                '''
            await connection.execute(q, 'dropbox_project_everest_folder_access_token', dropbox_project_everest_folder_access_token)
    print(">> Value added in column eg_general_configurations_data!")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())