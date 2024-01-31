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

    meta_keys = ['custom_footer_color_code', 'custom_header_color_code']
    async with pool.acquire() as connection:
        # Iterating over clients
        q = '''
            SELECT EWC.ID, EWCM.meta_key, EWCM.meta_value
            FROM eg_whitelabel_clients AS EWC
            INNER JOIN eg_whitelabel_client_meta AS EWCM ON EWC.ID = EWCM.client_id
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_clients = await connection.fetch(q, meta_keys)

        client_id_color_code_mapping = {}
        for row in db_result_clients:
            if row['id'] not in client_id_color_code_mapping:
                client_id_color_code_mapping[row['id']] = [None, None]
            if row['meta_key'] == 'custom_header_color_code':
                client_id_color_code_mapping[row['id']][0] = row['meta_value']
            else:
                client_id_color_code_mapping[row['id']][1] = row['meta_value']

        color_code_id_data = [[key, 'header_footer_color_data', escape.json_encode(value), False] for key, value in client_id_color_code_mapping.items()]

        async with connection.transaction():
            # Inserting color array in eg_whitelabel_client_meta
            q = '''
                INSERT INTO eg_whitelabel_client_meta(client_id, meta_key, meta_value, auto_load)
                VALUES ($1, $2, $3, $4);
                '''
            await connection.executemany(q, color_code_id_data)

            q = "DELETE FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]);"
            await connection.execute(q, meta_keys)

    print(">>> Added data successfully")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())