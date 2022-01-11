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


eg_video_courses = '''
CREATE TABLE eg_video_courses (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    l2_id INTEGER NOT NULL,
    course_name TEXT NOT NULL,
    course_logo_desktop TEXT NOT NULL,
    course_logo_mobile TEXT NOT NULL,
    orig_price NUMERIC(7, 2) NOT NULL,
    curr_price NUMERIC(7, 2) NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
);
'''

eg_video_course_and_video_mapping = '''
CREATE TABLE eg_video_course_and_video_mapping (
    ID SERIAL NOT NULL,
    course_id INTEGER NOT NULL,
    video_id INTEGER NOT NULL,
    is_free BOOLEAN,
    PRIMARY KEY (ID),
    UNIQUE(course_id, video_id),
    FOREIGN KEY (course_id) REFERENCES eg_video_courses(ID),
    FOREIGN KEY (video_id) REFERENCES eg_video_courses_dropbox_videos(ID)
);
'''

eg_video_courses_dropbox_videos = '''
CREATE TABLE eg_video_courses_dropbox_videos (
    ID SERIAL NOT NULL,
    origin_wl_id INTEGER NOT NULL,
    video_name TEXT NOT NULL,
    dropbox_video_path TEXT NOT NULL,
    dropbox_video_file_id TEXT,
    dropbox_video_thumbnail_path TEXT,
    dropbox_video_thumbnail_file_id TEXT,
    dropbox_video_thumbnail_preview_url TEXT,
    duration NUMERIC(7, 2) NOT NULL,
    language_id INTEGER,
    l2_id INTEGER,
    linked_live_class_schedule_id INTEGER,
    question_topic_tag_id INTEGER,
    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
    PRIMARY KEY (ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
    FOREIGN KEY (question_topic_tag_id) REFERENCES eg_global_question_tags(ID),
    FOREIGN KEY (linked_live_class_schedule_id) REFERENCES eg_zoom_scheduled_live_classes(ID)
);
'''


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
        async with connection.transaction():
            # Create new required tables
            await connection.execute(eg_video_courses)
            await connection.execute(eg_video_courses_dropbox_videos)
            await connection.execute(eg_video_course_and_video_mapping)
            # Update schema for existing tables
            for wlc in wl_clients:
                print('>> Updating tables for domain:', wlc["domain"])
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ADD COLUMN video_course_id INTEGER REFERENCES eg_video_courses(ID);
                    ''' % wlc["id"]
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ADD COLUMN video_course_id INTEGER REFERENCES eg_video_courses(ID);
                    ''' % wlc["id"]
                await connection.execute(q)
            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                    ADD COLUMN dropbox_video_thumbnail_path TEXT,
                    ADD COLUMN dropbox_video_thumbnail_file_id TEXT,
                    ADD COLUMN dropbox_video_thumbnail_preview_url TEXT;
                '''
            await connection.execute(q)


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
