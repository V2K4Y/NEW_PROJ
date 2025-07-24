import os
import asyncio, aiohttp
import asyncpg
from tornado import escape
from dotenv import load_dotenv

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        # Get the data of that video which are not mapped to any course.
        q = '''
            SELECT V.ID, V.dropbox_video_path
            FROM eg_video_courses_dropbox_videos AS V
            LEFT JOIN eg_video_course_and_video_mapping AS M ON V.ID = M.video_id
            WHERE M.video_id IS NULL;
            '''
        db_result_unmapped_uploaded_videos = await connection.fetch(q)
        
        if not db_result_unmapped_uploaded_videos:
            return print("No unmapped videos found.")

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
    
    dropbox_files_to_delete = []
    for video_data in db_result_unmapped_uploaded_videos:
        dropbox_files_to_delete.append({'file_path':dropbox_base_path_live_folder + video_data['dropbox_video_path'], 'id': video_data['id']})
    
    async with pool.acquire() as connection:
        for video_file in dropbox_files_to_delete:
            # Delete video files from dropbox
            async with aiohttp.ClientSession() as session:
                url = "https://api.dropboxapi.com/2/files/delete_v2"    # Dropbox api to delete file.
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "path": video_file['file_path']
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                if "error" in resp_json:
                    error_tag = (resp_json.get("error", {}).get("path_lookup", {}).get(".tag"))
                    with open('main_dropbox_unmapped_video_delete_error.log', 'a', encoding='utf-8') as f:
                        f.write(escape.json_encode({'video_id': video_file['id'],'dropbox_video_url': video_file['file_path'], 'error': resp_json}) + '\n')
                    if error_tag != 'not_found':
                        continue
            print(">> Unmapped video %s deleted successfully from Dropbox." % video_file['id'])
            async with connection.transaction():
                q = "DELETE FROM eg_dropbox_video_play_analytics WHERE video_id = $1;"
                await connection.execute(q, video_file['id'])

                q = "DELETE FROM eg_video_id_global_question_tags_mapping WHERE video_id = $1;"
                await connection.execute(q, video_file['id'])

                q = "DELETE FROM eg_video_courses_dropbox_videos WHERE ID = $1;"
                await connection.execute(q, video_file['id'])
            print(">> Unmapped video %s deleted successfully from all referenced table." % video_file['id'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())