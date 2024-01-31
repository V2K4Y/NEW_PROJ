import os, asyncpg, asyncio, jwt, aiohttp
from dotenv import load_dotenv
from tornado.web import escape
from hashlib import sha256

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

AUTH_COLUMNS_LIST = []

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # Iterating over clients
        q = '''
            SELECT EWC.ID, EWCM.meta_value
            FROM eg_whitelabel_clients AS EWC
            INNER JOIN eg_whitelabel_client_meta AS EWCM ON EWC.ID = EWCM.client_id
            WHERE meta_key = $1;
            '''
        db_result_clients = await connection.fetch(q, 'header_footer_color_data')

    color_code_id_data = []
    for client in db_result_clients:
        header_footer_color_data = escape.json_decode(client['meta_value'])
        if len(header_footer_color_data) == 2:
            header_footer_color_data.extend([None, None])
            color_code_id_data.append([escape.json_encode(header_footer_color_data), client['id'], 'header_footer_color_data'])
    
    async with pool.acquire() as connection:
        async with connection.transaction():
                # Inserting color array in eg_whitelabel_client_meta
                q = '''
                    UPDATE eg_whitelabel_client_meta
                    SET meta_value = $1
                    WHERE client_id = $2 AND meta_key = $3;
                    '''
                await connection.executemany(q, color_code_id_data)
                
    print(">>> Updated data successfully")
        

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())