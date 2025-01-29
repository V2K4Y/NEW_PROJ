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
        if resp.status != 200:
            return 0
        resp_json = await resp.json()
        return resp_json['size'] / 1024 / 1024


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

        batch_size = 50
        update_count = 0
        # Updating for live classes
        while True:
            update_count += batch_size

            q = '''
                SELECT ID, dropbox_recorded_video_path
                FROM eg_zoom_scheduled_live_classes
                WHERE dropbox_recorded_video_path IS NOT NULL AND dropbox_file_size IS NULL
                ORDER BY ID DESC LIMIT $1;
                '''
            db_result_schedules = await connection.fetch(q, batch_size)

            if db_result_schedules:
                schedule_ids_and_file_size_data = []
                for row in db_result_schedules:
                    file_size = await getFileSizeFromFilePath(row['dropbox_recorded_video_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    schedule_ids_and_file_size_data.append([file_size, row['id']])

                async with connection.transaction():
                    q = "UPDATE eg_zoom_scheduled_live_classes SET dropbox_file_size = $1 WHERE ID = $2;"
                    await connection.executemany(q, schedule_ids_and_file_size_data)
                print(">> Updated %s live class schedules." % update_count)
            else:
                print(">> No live class schedules to update.")
                break

        update_count = 0
        while True:  
            update_count += batch_size  

            # Updating for video courses
            q = '''
                SELECT ID, dropbox_video_path
                FROM eg_video_courses_dropbox_videos
                WHERE dropbox_video_path IS NOT NULL AND dropbox_file_size IS NULL
                ORDER BY ID DESC LIMIT $1;
                '''
            db_result_videos_and_paths = await connection.fetch(q, batch_size)

            if db_result_videos_and_paths:
                video_ids_and_file_size_data = []
                for row in db_result_videos_and_paths:
                    file_size = await getFileSizeFromFilePath(row['dropbox_video_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    video_ids_and_file_size_data.append([file_size, row['id']])
                async with connection.transaction():
                    q = "UPDATE eg_video_courses_dropbox_videos SET dropbox_file_size = $1 WHERE ID = $2;"
                    await connection.executemany(q, video_ids_and_file_size_data)
                print(">> Updated %s video courses." % batch_size)
            else:
                print(">> No video courses to update.")
                break

        update_count = 0
        while True:  
            update_count += batch_size  
            # Updating for E-library
            q = '''
                SELECT ID, dropbox_ebook_path
                FROM eg_ebook_courses_dropbox_ebooks
                WHERE dropbox_ebook_path IS NOT NULL AND dropbox_file_size IS NULL
                ORDER BY ID DESC LIMIT $1;
                '''
            db_result_ebooks_and_path = await connection.fetch(q, batch_size)

            if db_result_ebooks_and_path:
                ebook_ids_and_file_size_data = []
                for row in db_result_ebooks_and_path:
                    file_size = await getFileSizeFromFilePath(row['dropbox_ebook_path'], dropbox_base_path_live_folder, dropbox_move_data_from_temp_to_live_video_folder_access_token)
                    ebook_ids_and_file_size_data.append([file_size, row['id']])
                async with connection.transaction():
                    q = "UPDATE eg_ebook_courses_dropbox_ebooks SET dropbox_file_size = $1 WHERE ID = $2;"
                    await connection.executemany(q, ebook_ids_and_file_size_data)
                print(">> Updated %s E-book courses." % update_count)
            else:
                print(">> No E-book courses to update.")
                break


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())