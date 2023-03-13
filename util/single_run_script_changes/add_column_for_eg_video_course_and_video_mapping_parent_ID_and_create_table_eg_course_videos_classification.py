from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
import asyncpg
import asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (
    PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Create table eg_course_videos_classification
            q = '''
                CREATE TABLE eg_course_videos_classification (
                    ID SERIAL NOT NULL,
                    parent_name TEXT NOT NULL,
                    video_course_id INTEGER NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (video_course_id) REFERENCES eg_video_courses(ID)
                );
                '''
            await connection.execute(q)
            
            # Alter eg_video_course_and_video_mapping to have an extra column parent_id
            q = '''
                ALTER TABLE eg_video_course_and_video_mapping ADD COLUMN parent_id INTEGER,
                ADD FOREIGN KEY(parent_id) REFERENCES eg_course_videos_classification(ID);
                '''
            await connection.execute(q)

    print('Column (parent_id) in eg_video_course_and_video_mapping and table (eg_course_videos_classification) Created!')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
