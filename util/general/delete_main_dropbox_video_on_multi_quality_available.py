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


def getConfirmation(total_size):
    while True:
        confirm = input("The total amount of space that will be freed is %s GB. Would you like to proceed? (yes/no)?" % str(total_size / 1024))
        if confirm in ['yes', 'y']:
            return True
        elif confirm in ['no', 'n']:
            return False
        else:
            print("Invalid input. Please enter 'yes', 'y', 'no' or 'n'.")

async def getFileSizeFromFilePath(filePath, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token):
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
    if resp.status != 200:
        return None, 0
    # Size in MB and video resolution
    return resp_json.get("size", 0) / 1024 / 1024, resp_json.get("media_info", {}).get("metadata", {}).get("dimensions", {}).get("height", 0)


async def main(): 
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    choice = int(input("Enter choice 1 for live classes and 2 for Video Course: "))
    table_name_choice = table_name[choice - 1]
    table_column_name_choice = table_column_name[choice - 1]

    async with pool.acquire() as connection:
        # Get the data of live class recording those have uploaded about to 1 month past.
        q = '''
            SELECT ID, %s, multi_quality_data, dropbox_file_size
            FROM %s
            WHERE %s IS NOT NULL AND multi_quality_data IS NOT NULL AND resolution IS NULL
            ORDER BY ID DESC;
            ''' %(table_column_name_choice, table_name_choice, table_column_name_choice)
        db_result_live_class_recording_data = await connection.fetch(q)

        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_dropbox_config = await connection.fetch(q, ['dropbox_base_path_live_folder', 'dropbox_move_data_from_temp_to_live_video_folder_access_token'])
    dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token = '', ''
    for row in db_result_dropbox_config:
        if row['meta_key'] == 'dropbox_base_path_live_folder':
            dropbox_base_path_live_folder = row['meta_value']
        elif row['meta_key'] == 'dropbox_move_data_from_temp_to_live_video_folder_access_token':
            dropbox_move_data_from_temp_to_live_video_folder_access_token = row['meta_value']
    if not db_result_dropbox_config or dropbox_base_path_live_folder == '' or dropbox_move_data_from_temp_to_live_video_folder_access_token == '':
        return print("Upload video configuration not set")
    
    update_recording_files_data, update_recording_resolution_data, dropbox_files_to_delete, total_size_to_be_free = [], [], [], 0
    for recording_data in db_result_live_class_recording_data:
        print("processing %s id : %s" % ("live classes" if table_name == "eg_zoom_scheduled_live_classes" else "video course", recording_data['id'],))
        try:
            multi_quality_data = escape.json_decode(recording_data['multi_quality_data'])
            max_quality_video_data = reduce(lambda x, y: x if x[0] > y[0] else y, multi_quality_data)
            # Skip it if main video already replaced with hight quality data
            if max_quality_video_data[2] == recording_data[table_column_name_choice]:
                continue
            new_file_size, new_file_resolution = await getFileSizeFromFilePath(recording_data[table_column_name_choice], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
            if new_file_resolution != 0:
                if new_file_resolution == max_quality_video_data[0]:
                    dropbox_files_to_delete.append(dropbox_base_path_live_folder + recording_data[table_column_name_choice])
                    update_recording_files_data.append((max_quality_video_data[2], new_file_size if new_file_size is not None and new_file_size != 0 else recording_data['dropbox_file_size'], new_file_resolution, recording_data['id']))
                    total_size_to_be_free += recording_data['dropbox_file_size'] if recording_data['dropbox_file_size'] is not None else 0
                else:
                    update_recording_resolution_data.append((new_file_resolution, recording_data['id']))
        except Exception as e:
            print("Error (%s) with the %s ID %s and URL %s" % ( str(e), "live classes" if table_name == "eg_zoom_scheduled_live_classes" else "video course", recording_data['id'], recording_data[table_column_name_choice]))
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

        if total_size_to_be_free == 0:
            return print("No dropbox recording file to be delete for the live class.")

        # confirm before delete dropbox videos
        if getConfirmation(total_size_to_be_free) is False:
            return
        
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q, 'dropbox_move_data_from_temp_to_live_video_folder_access_token')
        for recording_index in range(len(update_recording_files_data)):
            # Delete video files from dropbox
            async with aiohttp.ClientSession() as session:
                url = "https://api.dropboxapi.com/2/files/delete_v2"    # Dropbox api to delete file.
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "path": dropbox_files_to_delete[recording_index]
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                if "error" in resp_json:
                    with open('main_dropbox_video_delete_error.log', 'a', encoding='utf-8') as f:
                        f.write(escape.json_encode({'video_id': update_recording_files_data[recording_index][3], 'dropbox_video_url': dropbox_files_to_delete[recording_index], 'error': resp_json}) + '\n')
                    continue
            # Update delete recoding path, file size and resolution
            async with connection.transaction():
                q = '''
                    UPDATE %s
                    SET %s = $1, dropbox_file_size = $2, resolution = $3
                    WHERE ID = $4;
                    ''' % (table_name, table_column_name_choice)
                await connection.execute(q, *update_recording_files_data[recording_index])

            print("%s recording successfully for the ID : %s" % ("live classes" if table_name == "eg_zoom_scheduled_live_classes" else "video course", update_recording_files_data[recording_index][3]))



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())