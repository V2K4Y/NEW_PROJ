import os
from dotenv import load_dotenv
import asyncpg, asyncio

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

PRIVILEDGE_CLIENT_ID = 1

def getWhitelabelClientMediaLocation(media_folder_name, eg_hosttable_prefix):
    eg_hosttable_prefix_hashed = eg_hosttable_prefix + 251994        # We add a random number offset to prevent exposing original client id in URL
    if media_folder_name:
        directory_location = "%s/%s/%s" % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed, media_folder_name)
        return directory_location
    else:
        return None

def checkImageExist(url):
    path_prefix = '../..'
    directory_location = getWhitelabelClientMediaLocation("video_course_images", PRIVILEDGE_CLIENT_ID)
    new_course_logo = "/%s/%s" % (directory_location, os.path.basename(url))
    reachable_path_course_logo = path_prefix + new_course_logo
    return os.path.exists(reachable_path_course_logo)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT ID, course_logo_desktop
            FROM eg_video_courses
            WHERE course_logo_desktop IS NOT NULL AND origin_wl_id = $1;
            '''
        db_video_courses_data = await connection.fetch(q, PRIVILEDGE_CLIENT_ID)
        corrupted_desktop_image_data = []
        for video_course in db_video_courses_data:
            check_image_exists = checkImageExist(video_course['course_logo_desktop'])
            if not check_image_exists:
                corrupted_desktop_image_data.append(video_course['course_logo_desktop'])
        async with connection.transaction():
            q = '''
                UPDATE eg_video_courses
                SET course_logo_desktop = NULL
                WHERE course_logo_desktop = ANY($1::TEXT[]);
                '''
            await connection.execute(q, corrupted_desktop_image_data)
    print(">>> Corrupted Video Course Desktop image path has been deleted Successfully.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())