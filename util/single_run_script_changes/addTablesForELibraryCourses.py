import asyncio, asyncpg
import dotenv, os

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
dotenv.load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


################################################################################################################
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_ebook_courses (
                    ID SERIAL NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    l2_id INTEGER NOT NULL,
                    course_name TEXT NOT NULL,
                    course_logo_desktop TEXT,
                    course_logo_mobile TEXT NOT NULL,
                    orig_price NUMERIC(7, 2) NOT NULL,
                    curr_price NUMERIC(7, 2) NOT NULL,
                    active BOOLEAN,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)

            q = '''
                CREATE TABLE eg_ebook_courses_dropbox_ebooks (
                    ID SERIAL NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    ebook_name TEXT NOT NULL,
                    dropbox_ebook_path TEXT NOT NULL,
                    dropbox_ebook_file_id TEXT NOT NULL,
                    lang_code INTEGER,
                    share_with_other_domains BOOLEAN,
                    question_topic_tag_id INTEGER,
                    total_views INTEGER NOT NULL DEFAULT 0,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
                    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
                    FOREIGN KEY (question_topic_tag_id) REFERENCES eg_global_question_tags(ID)
                );
                '''
            await connection.execute(q)

            q = '''
                CREATE TABLE eg_ebook_course_and_ebook_mapping (
                    ID SERIAL NOT NULL,
                    course_id INTEGER NOT NULL,
                    ebook_id INTEGER NOT NULL,
                    is_free BOOLEAN,
                    popularity INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (ID),
                    UNIQUE(course_id, ebook_id),
                    FOREIGN KEY (course_id) REFERENCES eg_ebook_courses(ID),
                    FOREIGN KEY (ebook_id) REFERENCES eg_ebook_courses_dropbox_ebooks(ID)
                );
                '''

            await connection.execute(q)
            print('Tables created for E-Library')

            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ADD COLUMN ebook_course_id INTEGER,
                    ADD FOREIGN KEY (ebook_course_id) REFERENCES eg_ebook_courses(ID);
                    ''' % wlc['id']
                await connection.execute(q)

                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ADD COLUMN ebook_course_id INTEGER,
                    ADD FOREIGN KEY (ebook_course_id) REFERENCES eg_ebook_courses(ID);
                    ''' % wlc['id']
                await connection.execute(q)
                print('Column added for ', wlc['domain'])


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())