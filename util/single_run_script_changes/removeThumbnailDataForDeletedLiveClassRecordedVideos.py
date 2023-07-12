import os
from dotenv import load_dotenv
import asyncpg, asyncio, aiohttp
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


def getDropboxAppsBasePaths():
    '''
    For security reason we never expose the credentials of dropbox app of live folder. Hence to achieve uploading on dropbox from
    client side, we first dump it in a temporary folder, and then from server side we move it into the actual folder. And to do that,
    the main dropbox app needs the root locations of both the apps, which is right now hard-coded below.
    '''
    return {
        "dropbox_base_path_temp_folder": "/Apps/edugorilla-testseries-temp-video-upload",
        "dropbox_base_path_live_folder": "/Apps/edugorilla-testseries-live-class-video-upload"
    }

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, dropbox_video_thumbnail_path, multi_quality_data
            FROM eg_zoom_scheduled_live_classes
            WHERE dropbox_recorded_video_path IS NULL AND dropbox_recorded_video_id IS NULL AND (multi_quality_data IS NOT NULL OR dropbox_video_thumbnail_path IS NOT NULL OR dropbox_video_thumbnail_file_id IS NOT NULL OR dropbox_video_thumbnail_preview_url IS NOT NULL);
            '''
        db_result_thumbnail_data = await connection.fetch(q)
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token'
            '''
        dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
    dropbox_files_to_delete, dropbox_path_config = list(), getDropboxAppsBasePaths()
    for thumbnail_data in db_result_thumbnail_data:
        if thumbnail_data['dropbox_video_thumbnail_path']:
            dropbox_files_to_delete.append(dropbox_path_config["dropbox_base_path_live_folder"] + thumbnail_data['dropbox_video_thumbnail_path'])
        if thumbnail_data['multi_quality_data']:
            # Delete multiple quality videos from dropbox as well if available
            multi_quality_data = escape.json_decode(thumbnail_data["multi_quality_data"])
            for video_data in multi_quality_data:
                dropbox_files_to_delete.append(dropbox_path_config["dropbox_base_path_live_folder"] + video_data[2])
    
    # Delete video files and thumbnails from dropbox
    if dropbox_files_to_delete:
        start_index, jump_index = 0, 900
        while start_index < len(dropbox_files_to_delete):
            entries = [{"path": file_path} for file_path in dropbox_files_to_delete[start_index:start_index+jump_index]]
            async with aiohttp.ClientSession() as session:
                url = "https://api.dropboxapi.com/2/files/delete_batch"
                req_headers = {
                    'Authorization': 'Bearer %s' % dropbox_move_data_from_temp_to_live_video_folder_access_token
                }
                data = {
                    "entries": entries
                }
                resp = await session.post(url, json=data, headers=req_headers)
                resp_json = await resp.json()
                if "error" in resp_json:
                    raise Exception("Unknown delete error")
            start_index += jump_index

        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    UPDATE eg_zoom_scheduled_live_classes
                    SET
                        multi_quality_data = NULL,
                        dropbox_video_thumbnail_path = NULL,
                        dropbox_video_thumbnail_file_id = NULL, 
                        dropbox_video_thumbnail_preview_url = NULL
                    WHERE ID = ANY($1::INT[]);
                    '''
                await connection.execute(q, [_['id'] for _ in db_result_thumbnail_data])
    print(">>> Thumbnail data for the deleted recorded videos of live classes has been cleared!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())