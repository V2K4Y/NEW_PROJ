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
            SELECT fcm_project_id, server_key
            FROM eg_fcm_project_id_server_key_mapping
            WHERE is_apn IS NULL;
            '''
        db_result_old_fcm_data = await connection.fetch(q)

    old_fcm_project_id_list, new_fcm_project_id_list = [], []
    for old_fcm_data in db_result_old_fcm_data:
        try:
            encoded_file_data = escape.json_decode(old_fcm_data['server_key'])
        except Exception as e:
            continue
        if isinstance(encoded_file_data, dict):
            if old_fcm_data['fcm_project_id'] != encoded_file_data['project_id']:
                old_fcm_project_id_list.append(old_fcm_data['fcm_project_id']) 
                new_fcm_project_id_list.append((encoded_file_data['project_id'], old_fcm_data['server_key']))


    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                DELETE FROM eg_fcm_project_id_server_key_mapping
                WHERE fcm_project_id = ANY($1::TEXT[]);
                '''
            await connection.execute(q, old_fcm_project_id_list)
            q = '''
                INSERT INTO eg_fcm_project_id_server_key_mapping (fcm_project_id, server_key)
                VALUES ($1, $2)
                ON CONFLICT (fcm_project_id) DO UPDATE
                SET server_key = $2; 
                '''
            await connection.executemany(q, new_fcm_project_id_list)

    print("The incorrect FCM data has been deleted and new data updated successfully in Database.")
            

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())