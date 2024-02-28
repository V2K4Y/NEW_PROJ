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
        async with connection.transaction():
            q = '''
                UPDATE eg_live_class_courses
                SET demo_video_thumbnail_preview_url = REPLACE(demo_video_thumbnail_preview_url, '&dl=0', '&dl=1')
                WHERE demo_video_thumbnail_preview_url IS NOT NULL AND demo_video_thumbnail_preview_url != REPLACE(demo_video_thumbnail_preview_url, '&dl=0', '&dl=1');
                '''
            await connection.execute(q)
            print('Live class course Demo Video Thumbnail URL updated successfull.')

            q = '''
                UPDATE eg_video_courses_dropbox_videos
                SET dropbox_video_thumbnail_preview_url = REPLACE(dropbox_video_thumbnail_preview_url, '&dl=0', '&dl=1')
                WHERE dropbox_video_thumbnail_preview_url IS NOT NULL AND dropbox_video_thumbnail_preview_url != REPLACE(dropbox_video_thumbnail_preview_url, '&dl=0', '&dl=1');
                '''
            await connection.execute(q)
            print('Video Course Video Thumbnail URL updated successfull.')

            q = '''
                UPDATE eg_zoom_scheduled_live_classes
                SET dropbox_video_thumbnail_preview_url = REPLACE(dropbox_video_thumbnail_preview_url, '&dl=0', '&dl=1')
                WHERE dropbox_video_thumbnail_preview_url IS NOT NULL AND dropbox_video_thumbnail_preview_url != REPLACE(dropbox_video_thumbnail_preview_url, '&dl=0', '&dl=1');
                '''
            await connection.execute(q)
            print('Live class recorded video Thumbnail URL updated successfull.')
        
    print('All Videos thumbnail URL has been updated successfully.')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
