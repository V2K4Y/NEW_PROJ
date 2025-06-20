import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp, csv, os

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


async def getFileSizeFromFilePath(filePath, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, video_id, file_type):
    async with aiohttp.ClientSession() as session:
        url = "https://api.dropboxapi.com/2/files/get_metadata"
        req_headers = {
            'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
        }
        data = {
            "path": dropbox_base_path_live_folder + filePath
         }
        resp = await session.post(url, json=data, headers=req_headers)
        resp_json = await resp.json()
    response = resp_json.get("size", 0) / 1024 / 1024  # Size in MB
    if resp.status != 200 or response == 0:
        if resp.status != 200:
            response = False
        get_file_size_status = "unknown_error"
        if resp_json.get("size", 0) == 0:
            get_file_size_status = "file_size_zero"
        error = resp_json.get("error")
        if error and error.get(".tag") == "path" and error["path"].get(".tag") == "not_found":
            get_file_size_status = "file_not_found"
            response = -1  # File not found
        csv_file_name = 'get_dropbox_file_size_error.csv'
        csv_header = ['File ID', 'File Type', 'File Not Found Status', 'Response', 'File Path']
        is_file_exist = os.path.isfile(csv_file_name)
        with open(csv_file_name, 'a', newline='') as f:
            csv_writer = csv.writer(f)
            if not is_file_exist:
                csv_writer.writerow(csv_header)
            csv_writer.writerow([video_id, file_type, get_file_size_status, resp_json, filePath])

    print(">>> Get %s (ID - %s) file size from dropbox with response : %s" % (file_type, video_id, response))
    return response

async def updateItemsFileSize(pool, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, column_type, table_type, file_type, is_live_class):
    batch_size, batch_start = 100, 0
    async with pool.acquire() as connection:
        while True:
            q = '''
                SELECT ID, %s
                FROM %s
                WHERE %s IS NOT NULL AND (dropbox_file_size IS NULL OR dropbox_file_size = 0)
                ORDER BY ID desc
                LIMIT $1 OFFSET $2;
                ''' % (column_type, table_type, column_type)
            db_result_data = await connection.fetch(q, batch_size, batch_start)
            if not db_result_data:
                break
            item_ids_and_file_size_data, not_found_file = [], []
            for row in db_result_data:
                file_size = await getFileSizeFromFilePath(row[column_type], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, row['id'], file_type)
                if  file_size is False:
                    continue
                if file_size == -1:
                    not_found_file.append([row['id']])
                else:
                    item_ids_and_file_size_data.append([file_size, row['id']])
            async with connection.transaction():
                q = '''
                    UPDATE %s 
                    SET dropbox_file_size = $1 
                    WHERE ID = $2;
                    ''' % table_type
                await connection.executemany(q, item_ids_and_file_size_data)
                
                Additional_live_class_cond = '%s = NULL,' % column_type if is_live_class else ''
                q = '''
                    UPDATE %s 
                    SET %s dropbox_file_size = NULL
                    WHERE ID = $1;
                    ''' % (table_type, Additional_live_class_cond)
                await connection.executemany(q, not_found_file)

            print("The updated file size count for %s is %s, with %s files not found, for batches from %s to %s." % (file_type, len(item_ids_and_file_size_data), len(not_found_file), batch_start, batch_start + batch_size))
            batch_start += batch_size
   
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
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

    # Update live class recording file size
    await updateItemsFileSize(pool, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, 'dropbox_recorded_video_path', 'eg_zoom_scheduled_live_classes', 'live class', True)

    # Update Video course videos file size
    await updateItemsFileSize(pool, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, 'dropbox_video_path', 'eg_video_courses_dropbox_videos', 'video course video', False)

    # Update E Library ebooks file size
    await updateItemsFileSize(pool, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token, 'dropbox_ebook_path', 'eg_ebook_courses_dropbox_ebooks', 'e-book', False)

    
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())