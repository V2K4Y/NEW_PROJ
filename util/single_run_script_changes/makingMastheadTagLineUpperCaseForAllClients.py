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
        q = '''
            SELECT client_id, meta_value
            FROM eg_whitelabel_client_meta
            WHERE meta_key= $1;
            '''
        db_result_masthead_data = await connection.fetch(q, 'homepage_masthead')
        
    masthead_tagline_data_list = []
    for row in db_result_masthead_data:
        if row['meta_value']:
            masthead_data = escape.json_decode(row['meta_value'])
            if masthead_data.get('tagline'):
                masthead_data['tagline'] = masthead_data.get('tagline').upper()
                masthead_tagline_data_list.append([escape.json_encode(masthead_data), row['client_id'], 'homepage_masthead'])
    
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                UPDATE eg_whitelabel_client_meta
                SET meta_value = $1
                WHERE client_id = $2 AND meta_key = $3;
                '''
            await connection.executemany(q, masthead_tagline_data_list)
        
        print(">>>>>>>> Masthead tagline changed in uppercase for all clients")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())