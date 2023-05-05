import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    id_list = []
    async with pool.acquire() as connection:
        q = "SELECT ID, meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1';"
        db_result_ft_ios_app_created = await connection.fetch(q, 'ft_ios_app_created')
        
        for result in db_result_ft_ios_app_created:
            ft_ios_app_created_json = escape.json_decode(result['meta_value'])
            
            if not ft_ios_app_created_json:
                id_list.append(result['id'])
            
            elif not ft_ios_app_created_json.get('ios_main_app_url') and 'app_id' not in ft_ios_app_created_json:
                id_list.append(result['id'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_whitelabel_client_features WHERE ID = ANY($1::INT[]);"
            await connection.execute(q, id_list)

    print("All empty keys %s are deleted" % id_list)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())