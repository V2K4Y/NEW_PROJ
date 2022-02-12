import os
from dotenv import load_dotenv
import asyncpg, asyncio

dotenv_path = os.path.join('../..', '.env')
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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Add user id column
            q = "ALTER TABLE eg_video_courses ADD COLUMN user_id INTEGER;"
            await connection.execute(q)
            q = "ALTER TABLE eg_video_courses_dropbox_videos ADD COLUMN user_id INTEGER;"
            await connection.execute(q)
            # Update Atif's user id for videos uploaded on Careerbreeder
            q = "UPDATE eg_video_courses SET user_id = 210 WHERE origin_wl_id = 2;"
            await connection.execute(q)
            q = "UPDATE eg_video_courses_dropbox_videos SET user_id = 210 WHERE origin_wl_id = 2;"
            await connection.execute(q)
            # Update Anusar's user id for videos uploaded on EduGorilla
            q = "UPDATE eg_video_courses SET user_id = 41385 WHERE origin_wl_id = 1;"
            await connection.execute(q)
            q = "UPDATE eg_video_courses_dropbox_videos SET user_id = 41385 WHERE origin_wl_id = 1;"
            await connection.execute(q)
            # Update user id of 1 for videos uploaded in other domains as we don't have any option now
            q = "UPDATE eg_video_courses SET user_id = 1 WHERE user_id IS NULL;"
            await connection.execute(q)
            q = "UPDATE eg_video_courses_dropbox_videos SET user_id = 1 WHERE user_id IS NULL;"
            await connection.execute(q)
            # Set "NOT NULL" constraint
            q = "ALTER TABLE eg_video_courses ALTER COLUMN user_id SET NOT NULL;" 
            await connection.execute(q)
            q = "ALTER TABLE eg_video_courses_dropbox_videos ALTER COLUMN user_id SET NOT NULL;" 
            await connection.execute(q)
            # Add shareable with other domains column
            q = "ALTER TABLE eg_video_courses_dropbox_videos ADD COLUMN share_with_other_domains BOOLEAN;"
            await connection.execute(q)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())