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
        q = "SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 ORDER BY ID;"
        db_result_homepage_customization_data = await connection.fetch(q, 'ft_allow_homepage_customization')
        print(">> data fetched for homepage customization")
        updated_homepage_customization_data = []
        print(">> preparing data...")
        for data in db_result_homepage_customization_data:
            ft_homepage_customization = escape.json_decode(data['meta_value'])
            if len(ft_homepage_customization) == 3:
                ft_homepage_customization[2] = True
            updated_homepage_customization_data.append([escape.json_encode(ft_homepage_customization), 'ft_allow_homepage_customization', data['client_id']])
        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_features 
                SET meta_value = $1
                WHERE meta_key = $2 AND client_id = $3;
                '''
            await connection.executemany(q, updated_homepage_customization_data)
    print("All data updated")
    print(">> Execution Completed")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())