import os
from dotenv import load_dotenv
import asyncpg, asyncio, json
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
 
def dumpOldFCMDataInJson(old_data):
    with open('old_fcm_project_id_server_key.json', mode="w") as f:
        f.write(json.dumps(old_data))
    print('Old FCM project_id and server_key dumped into "old_fcm_project_id_server_key.json"')

async def updateNewFCMData(pool, new_data):
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                INSERT INTO eg_fcm_project_id_server_key_mapping (fcm_project_id, server_key)
                VALUES ($1, $2)
                ON CONFLICT (fcm_project_id) DO UPDATE
                SET server_key = $2;
                '''
            await connection.executemany(q, new_data)
    print("The new FCM data updated successfully in Database.")

async def main():
    fcm_json_dir_path = "SERVICE_ACCOUNT_FIREBASE"     # Used directory path to locate folder containing service account json files
    if not os.path.exists(fcm_json_dir_path):
        return print('Error: fcm_json_dir_path does not exist')
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    new_fcm_project_id_server_key_list, old_fcm_project_id_server_key_list = [], []
    for file in os.listdir(fcm_json_dir_path):
        filename, file_extension = os.path.splitext(file)
        if file_extension.lower() == '.json':
            with open(fcm_json_dir_path+ '/' + file) as f:
                encoded_file_data = escape.json_encode(json.load(f))
                new_fcm_project_id_server_key_list.append((encoded_file_data['project_id'], encoded_file_data))
            async with pool.acquire() as connection:
                q = '''
                    SELECT fcm_project_id, server_key
                    FROM eg_fcm_project_id_server_key_mapping
                    WHERE fcm_project_id = $1;
                    '''
                old_fcm_data = await connection.fetchrow(q, filename)
                if old_fcm_data:
                    old_fcm_project_id_server_key_list.append((old_fcm_data['fcm_project_id'], old_fcm_data['server_key']))

    dumpOldFCMDataInJson(old_fcm_project_id_server_key_list)
    await updateNewFCMData(pool, new_fcm_project_id_server_key_list)
            

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())