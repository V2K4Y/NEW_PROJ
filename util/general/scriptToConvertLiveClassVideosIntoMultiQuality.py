import os, asyncio, asyncpg, aiohttp
from dotenv import load_dotenv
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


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
    # Harcode live class schedule IDs to be converted to multi quality here.
    scheduled_live_class_ids_list = []

    if not scheduled_live_class_ids_list:
        print('>>> Please enter Scheduled Live Class IDs to continue!')
        return
    
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    
    for scheduled_live_class_id in scheduled_live_class_ids_list:      
        async with pool.acquire() as connection:
            q = 'SELECT dropbox_recorded_video_id, dropbox_recorded_video_path FROM eg_zoom_scheduled_live_classes WHERE ID = $1;'
            db_row_video_data = await connection.fetchrow(q, scheduled_live_class_id)
            q = '''
                SELECT meta_key, meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = ANY($1::TEXT[]);
                '''
            db_row_dropbox_data = await connection.fetch(q, ['dropbox_live_class_video_upload_access_token', 'multi_video_quality_helper_service_config'])
        dropbox_data_dict = {_['meta_key']:_['meta_value'] for _ in db_row_dropbox_data}
        
        multi_video_config = escape.json_decode(dropbox_data_dict['multi_video_quality_helper_service_config'])
        async with aiohttp.ClientSession() as session:
            url = "%s/api/v1/multi_video_split_and_upload" % multi_video_config['url']
            payload = {
                'dropbox_base_path_live_folder': getDropboxAppsBasePaths()['dropbox_base_path_live_folder'],
                'video_id': scheduled_live_class_id,
                'access_key': multi_video_config['access_key'],
                'dropbox_live_class_video_upload_access_token': dropbox_data_dict['dropbox_live_class_video_upload_access_token'],
                'dropbox_video_file_id': db_row_video_data['dropbox_recorded_video_id'],
                'dropbox_video_path': db_row_video_data['dropbox_recorded_video_path'],
                'from_live_class': True
            }
            await session.post(url, data=payload)
        print(">>> multi_video_quality_helper_service started successfully for the Live Class Schedule ID: %s" % scheduled_live_class_id)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())