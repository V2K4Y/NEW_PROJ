import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp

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


async def getFileSizeFromFilePath(filePath, dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token):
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
    if resp.status != 200:
            error = resp_json.get("error")
            if error and error.get(".tag") == "path" and error["path"].get(".tag") == "not_found":
                return -1  # File not found
            return False  # Some other error

    return resp_json.get("size", 0) / 1024 / 1024  # Size in MB
   
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = ANY($1::TEXT[]);
            '''
        db_result_dropbox_config = await connection.fetch(q, ['dropbox_base_path_temp_folder', 'dropbox_base_path_live_folder', 'dropbox_move_data_from_temp_to_live_video_folder_access_token'])
        dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token = '', ''
        for row in db_result_dropbox_config:
            if row['meta_key'] == 'dropbox_base_path_live_folder':
                dropbox_base_path_live_folder = row['meta_value']
            elif row['meta_key'] == 'dropbox_move_data_from_temp_to_live_video_folder_access_token':
                dropbox_move_data_from_temp_to_live_video_folder_access_token = row['meta_value']
        
        q = "SELECT id FROM eg_zoom_scheduled_live_classes ORDER BY id DESC LIMIT 1;"
        eg_zoom_scheduled_live_classes_last_id = await connection.fetchval(q)

        batch_size = 100
        update_count = 0
        intial_point=0
        # Updating for live classes
        with open("updateFileSizeOfAllCourses.txt", "a") as f: 
            f.write("eg_zoom_scheduled_live_classes file empty id\n")
        while True:
            q = '''
                SELECT ID, dropbox_recorded_video_path
                FROM eg_zoom_scheduled_live_classes
                WHERE dropbox_recorded_video_path IS NOT NULL AND (dropbox_file_size IS NULL OR dropbox_file_size = 0) AND (ID BETWEEN $1 AND $2);
                '''
            db_result_schedules = await connection.fetch(q, intial_point, intial_point + batch_size)
            update_count += len(db_result_schedules)
            if db_result_schedules:
                schedule_ids_and_file_size_data = []
                not_found_file = []
                for row in db_result_schedules:
                    file_size = await getFileSizeFromFilePath(row['dropbox_recorded_video_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    if  file_size is False:
                        continue
                    if file_size == -1:
                       not_found_file.append([row['id']])
                    else:
                        schedule_ids_and_file_size_data.append([file_size, row['id']])

                async with connection.transaction():
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes 
                        SET dropbox_file_size = $1 
                        WHERE ID = $2;
                        '''
                    await connection.executemany(q, schedule_ids_and_file_size_data)
                    
                    q = '''
                        UPDATE eg_zoom_scheduled_live_classes 
                        SET dropbox_recorded_video_path = NULL AND dropbox_file_size = NULL
                        WHERE ID = $1;
                        '''
                    await connection.executemany(q, not_found_file)
                print(">> Updated %s live class schedules." % update_count)
                if not_found_file:
                    print("not_found live class id", not_found_file)
                    with open("updateFileSizeOfAllCourses.txt", "a") as f: 
                        f.write(str(not_found_file) + "\n")
    
            elif intial_point > eg_zoom_scheduled_live_classes_last_id:
                print(">> No live class schedules to update.")
                break
            intial_point += batch_size

        with open("updateFileSizeOfAllCourses.txt", "a") as f: 
            f.write("\n\neg_video_courses_dropbox_videos\n")

        q = "SELECT id FROM eg_video_courses_dropbox_videos ORDER BY id DESC LIMIT 1;"
        eg_video_courses_dropbox_videos_last_id = await connection.fetchval(q)
        
        update_count = 0
        intial_point = 0
        while True:  
              
            # Updating for video courses
            q = '''
                SELECT ID, dropbox_video_path
                FROM eg_video_courses_dropbox_videos
                WHERE dropbox_video_path IS NOT NULL AND (dropbox_file_size IS NULL OR dropbox_file_size = 0) AND (ID BETWEEN $1 AND $2);
                '''
            db_result_videos_and_paths = await connection.fetch(q, intial_point, intial_point + batch_size)
            update_count += len(db_result_videos_and_paths)

            if db_result_videos_and_paths:
                video_ids_and_file_size_data = []
                not_found_file=[]
                for row in db_result_videos_and_paths:
        
                    file_size = await getFileSizeFromFilePath(row['dropbox_video_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    if  file_size is False:
                            continue
                    if file_size == -1:
                        not_found_file.append([row['id']])
                    else:
                        video_ids_and_file_size_data.append([file_size, row['id']])
                async with connection.transaction():
                    q =    '''
                           UPDATE eg_video_courses_dropbox_videos 
                           SET dropbox_file_size = $1 
                           WHERE ID = $2
                           '''
                    await connection.executemany(q, video_ids_and_file_size_data)
                    q =   '''
                          UPDATE eg_video_courses_dropbox_videos
                          SET dropbox_file_size = NULL
                          WHERE ID = $1;
                          '''
                    await connection.executemany(q,not_found_file)
                
                print(">> Updated %s video courses." % update_count)
                if not_found_file:
                    print("not_found video course id", not_found_file)
                    with open("updateFileSizeOfAllCourses.txt", "a") as f: 
                        f.write(str(not_found_file) + "\n")
            elif intial_point > eg_video_courses_dropbox_videos_last_id:
                print(">> No video courses to update.")
                break
            intial_point += batch_size


        with open("updateFileSizeOfAllCourses.txt", "a") as f: 
            f.write("\n\neg_ebook_courses_dropbox_ebooks\n")

        q = "SELECT id FROM eg_ebook_courses_dropbox_ebooks ORDER BY id DESC LIMIT 1;"
        eg_ebook_courses_dropbox_ebooks_last_id = await connection.fetchval(q)
        
        update_count = 0
        intial_point = 0
        while True: 
    
            # Updating for E-library
            q = '''
                SELECT ID, dropbox_ebook_path
                FROM eg_ebook_courses_dropbox_ebooks
                WHERE dropbox_ebook_path IS NOT NULL AND (dropbox_file_size IS NULL OR dropbox_file_size = 0) AND (ID BETWEEN $1 AND $2);
                '''
            db_result_ebooks_and_path = await connection.fetch(q, intial_point, intial_point + batch_size)
            update_count += len(db_result_videos_and_paths)

            if db_result_ebooks_and_path:
                ebook_ids_and_file_size_data = []
                not_found_file=[]
                for row in db_result_ebooks_and_path:
                    file_size = await getFileSizeFromFilePath(row['dropbox_ebook_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    if  file_size is False:
                        continue
                    if file_size == -1:
                        not_found_file.append([row['id']])
                    else:
                        ebook_ids_and_file_size_data.append([file_size, row['id']])
                async with connection.transaction():
                    q = '''
                           UPDATE eg_ebook_courses_dropbox_ebooks 
                           SET dropbox_file_size = $1
                           WHERE ID = $2
                        '''
                    await connection.executemany(q, ebook_ids_and_file_size_data)
                    print(">> Updated %s E-book courses." % update_count)
                    q = '''
                          UPDATE eg_ebook_courses_dropbox_ebooks
                          SET dropbox_file_size = NULL
                          WHERE ID = $1; 
                          '''
                    await connection.executemany(q, not_found_file)
                intial_point += batch_size
                print(">> Updated %s video courses." % update_count)
                if not_found_file:
                    print("not_found ebook id", not_found_file)
                    with open("updateFileSizeOfAllCourses.txt", "a") as f: 
                        f.write(str(not_found_file) + "\n")
            elif intial_point > eg_ebook_courses_dropbox_ebooks_last_id:
                print(">> No E-book courses to update.")
                break
            intial_point += batch_size


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())