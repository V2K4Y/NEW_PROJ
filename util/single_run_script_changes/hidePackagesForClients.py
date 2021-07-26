import os, json, csv
from dotenv import load_dotenv
import asyncpg, asyncio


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

    client_ids_list =  [122, 135, 137, 138, 141, 258, 329, 379, 421] 

    client_ids = [[client_id , 'ft_hide_packages', '1'] for client_id in client_ids_list] 

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_whitelabel_client_features (client_id, meta_key, meta_value) 
                VALUES ($1, $2, $3) 
                ON CONFLICT (client_id, meta_key) DO NOTHING;
                '''
            await connection.executemany(q, client_ids)
            print(">> Rows inserted in eg_whitelabel_client_features")
        

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
