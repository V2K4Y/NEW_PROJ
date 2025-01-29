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

async def updateCourseBannerImageURL(pool, table_name):
    async with pool.acquire() as connection:
        q = '''
            SELECT ID, course_logo_mobile, course_logo_desktop
            FROM %s
            WHERE (course_logo_mobile IS NOT NULL AND course_logo_mobile ilike '%s') OR (course_logo_desktop IS NOT NULL AND course_logo_desktop ilike '%s');
            ''' % (table_name, 'static%', 'static%')
        db_courses_data = await connection.fetch(q)
        corrupted_course_banner_image_data = []
        for course in db_courses_data:
            updated_desktop_image = ('/' + course['course_logo_desktop']) if course['course_logo_desktop'] and course['course_logo_desktop'][:6] == 'static' else course['course_logo_desktop']
            updated_mobile_image = ('/' + course['course_logo_mobile']) if course['course_logo_mobile'] and course['course_logo_mobile'][:6] == 'static' else course['course_logo_mobile']
            corrupted_course_banner_image_data.append([updated_desktop_image, updated_mobile_image, course['id']])
        async with connection.transaction():
            q = '''
                UPDATE %s
                SET course_logo_desktop = $1, course_logo_mobile = $2
                WHERE ID = $3;
                ''' % table_name
            await connection.executemany(q, corrupted_course_banner_image_data)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Video Course banner image URL update to fix the image access issue in mobie devices
    await updateCourseBannerImageURL(pool, 'eg_video_courses')
    print(">>> Corrupted Video Course image path has been updated Successfully.")

    # E-Library banner image URL update to fix the image access issue in mobie devices
    await updateCourseBannerImageURL(pool, 'eg_ebook_courses')
    print(">>> Corrupted E-Library image path has been updated Successfully.")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())