import os
from dotenv import load_dotenv
import asyncpg
import asyncio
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
        q = "SELECT ID FROM eg_whitelabel_clients WHERE ID != 1 ORDER BY ID;"
        db_result_clients = await connection.fetch(q)

        for client in db_result_clients:
            client_id = client['id']
            
            q = "SELECT ID, meta_tag_data FROM eg_%s_exam_subscription;" % client_id
            db_result_meta_data = await connection.fetch(q)
            
            updated_meta_data_list = []
            for meta_data in db_result_meta_data:
                updated_meta_data = {}
                if meta_data['meta_tag_data']:
                    try:
                        decoded_data = escape.json_decode(meta_data['meta_tag_data'])
                        if decoded_data.get('html_meta_string'):
                            inner_data  = escape.json_decode(decoded_data.get('html_meta_string'))
                            if 'html_meta_string' in inner_data:
                                updated_meta_data = inner_data
                    except Exception as e:
                        print("Error decoding JSON for client %s, L2 ID %s: %s" % (client_id, meta_data['id'], e))
                
                if updated_meta_data:
                    updated_meta_data_list.append((meta_data['id'], escape.json_encode(updated_meta_data)))

            if updated_meta_data_list:
                async with connection.transaction():
                    q = 'UPDATE eg_%s_exam_subscription SET meta_tag_data = $2 WHERE ID = $1;' % client_id
                    await connection.executemany(q, updated_meta_data_list)
                print(">>> Updated meta_data for client ID = %s" % client_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())