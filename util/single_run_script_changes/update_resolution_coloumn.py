import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
from tornado import escape
from functools import reduce

table_name = ["eg_zoom_scheduled_live_classes", "eg_video_courses_dropbox_videos"]
table_column_name = ["dropbox_recorded_video_path", "dropbox_video_path"]

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])



async def getFileSizeFromFilePath(filePath, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, video_id):
    async with aiohttp.ClientSession() as session:
        url = "https://api.dropboxapi.com/2/files/get_metadata"
        req_headers = {
            'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
        }
        data = {
            "path": dropbox_base_path_live_folder + filePath,
            "include_media_info": True
        }
        resp = await session.post(url, json=data, headers=req_headers)
        resp_json = await resp.json()
        with open('update_resolution_error.log', 'a', encoding='utf-8') as f:
            f.write("Video id: %s" % video_id + "\n" + "path: %s" % (dropbox_base_path_live_folder + filePath) + "\n" + "Error: %s" % (escape.json_encode(resp_json)) + "\n\n\n")
    if resp.status != 200:
        return '0x0'
    # Size in MB and video resolution
    dimensions = resp_json.get("media_info", {}).get("metadata", {}).get("dimensions", {})
    return '%sx%s' % (dimensions.get("width", 0), dimensions.get("height", 0))


async def main(): 
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    choice = int(input("Enter choice 1 for live classes and 2 for Video Course: "))
    table_name_choice = table_name[choice - 1]
    table_column_name_choice = table_column_name[choice - 1]

    async with pool.acquire() as connection:
        # Get the data of live class recording those have uploaded about to 1 month past.
        q = '''
            SELECT ID, %s
            FROM %s
            WHERE %s IS NOT NULL
            ORDER BY ID DESC;
            ''' %(table_column_name_choice, table_name_choice, table_column_name_choice)
        db_result_live_class_recording_data = await connection.fetch(q)

        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_dropbox_config = await connection.fetch(q, ['dropbox_base_path_live_folder', 'dropbox_move_data_from_temp_to_live_video_folder_access_token'])

        async with connection.transaction():
            # Change resolution column type from INTEGER to TEXT
            q = "ALTER TABLE eg_video_courses_dropbox_videos ALTER COLUMN resolution TYPE TEXT;"
            await connection.execute(q)

            q = "ALTER TABLE eg_zoom_scheduled_live_classes ALTER COLUMN resolution TYPE TEXT;"
            await connection.execute(q)

    dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token = '', ''
    for row in db_result_dropbox_config:
        if row['meta_key'] == 'dropbox_base_path_live_folder':
            dropbox_base_path_live_folder = row['meta_value']
        elif row['meta_key'] == 'dropbox_move_data_from_temp_to_live_video_folder_access_token':
            dropbox_move_data_from_temp_to_live_video_folder_access_token = row['meta_value']
    if not db_result_dropbox_config or dropbox_base_path_live_folder == '' or dropbox_move_data_from_temp_to_live_video_folder_access_token == '':
        return print("Upload video configuration not set")
    
    update_recording_resolution_data = []
    for recording_data in db_result_live_class_recording_data:
        print("processing %s id : %s" % ("live classes" if table_name_choice == "eg_zoom_scheduled_live_classes" else "video course", recording_data['id']))
        try:
            new_file_resolution = await getFileSizeFromFilePath(recording_data[table_column_name_choice], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, recording_data['id'])
            print("new_file_resolution", new_file_resolution)
            if new_file_resolution and new_file_resolution != "0x0":
                update_recording_resolution_data.append((new_file_resolution, recording_data['id']))
        except Exception as e:
            print("Error (%s) with the %s ID %s and URL %s" % ( str(e), "live classes" if table_name_choice == "eg_zoom_scheduled_live_classes" else "video course", recording_data['id'], recording_data[table_column_name_choice]))
            continue
    async with pool.acquire() as connection:
        # Update recording video resolution if required
        if update_recording_resolution_data:
            async with connection.transaction():
                q = '''
                    UPDATE %s
                    SET resolution = $1
                    WHERE ID = $2;
                    ''' %(table_name_choice)
                await connection.executemany(q, update_recording_resolution_data)

            print(">>> Recording video resolution data updated successfully.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())