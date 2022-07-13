import asyncio, asyncpg
from tornado import escape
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

    default_course_name = "Previous scheduled classes"
    default_new_live_class_course = []
    default_scheduler_id = 1
    default_course_description = {
        'subjects': dict(),
        'about': ""
    }
    default_course_description = escape.json_encode(default_course_description)

    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        db_result_wl_clients = await connection.fetch(q)

        q = "SELECT DISTINCT origin_wl_id FROM eg_zoom_scheduled_live_classes ORDER BY origin_wl_id;"
        db_result_clients_scheduled_live_classes = await connection.fetch(q)

        for wlc in db_result_clients_scheduled_live_classes:
            q = "SELECT ID FROM eg_%s_exam_subscription WHERE level = 2 LIMIT 1;" % wlc['origin_wl_id']
            random_l2_id = await connection.fetchval(q)

            q = "SELECT (date_created - interval '1 day') as date_created, date_created AS start_date FROM eg_zoom_scheduled_live_classes WHERE origin_wl_id = $1 ORDER BY date_created LIMIT 1;"
            course_dates = await connection.fetchrow(q,  wlc['origin_wl_id'])

            default_new_live_class_course.append([wlc['origin_wl_id'], random_l2_id, default_scheduler_id, default_course_name, default_course_description, 1, "", 0, 0, False, course_dates['date_created'], course_dates['start_date']])


        async with connection.transaction():
            q = '''
                CREATE TABLE eg_live_class_courses (
                    ID SERIAL NOT NULL,
                    course_name TEXT NOT NULL,
                    description JSON NOT NULL,
                    origin_wl_id INTEGER NOT NULL,
                    scheduler_user_id INTEGER NOT NULL,
                    l2_id INTEGER NOT NULL,
                    lang_code INTEGER,
                    course_logo_desktop TEXT,
                    course_logo_mobile TEXT NOT NULL,
                    orig_price NUMERIC(7, 2) NOT NULL,
                    curr_price NUMERIC(7, 2) NOT NULL,
                    active BOOLEAN,
                    course_start_date TIMESTAMP WITH TIME ZONE NOT NULL,
                    course_end_date TIMESTAMP WITH TIME ZONE NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)
            print('>>> Tables created for E-Library')

            q = '''
                ALTER TABLE eg_zoom_scheduled_live_classes
                ADD COLUMN subject_id VARCHAR(255),
                ADD COLUMN course_id INTEGER,
                ADD FOREIGN KEY(course_id) REFERENCES eg_live_class_courses(ID);
                '''
            await connection.execute(q)
            print('>>> Added columns subject_id and course_id in eg_zoom_scheduled_live_classes')

            # Update schema for existing tables
            for wlc in db_result_wl_clients:
                print('>> Updating tables for domain:', wlc["domain"])
                q = '''
                    ALTER TABLE eg_%s_payment_temp_session
                    ADD COLUMN live_class_course_id INTEGER REFERENCES eg_live_class_courses(ID);
                    ''' % wlc["id"]
                await connection.execute(q)
                q = '''
                    ALTER TABLE eg_%s_payment_transactions
                    ADD COLUMN live_class_course_id INTEGER REFERENCES eg_live_class_courses(ID);
                    ''' % wlc["id"]
                await connection.execute(q)

            for default_course_data in default_new_live_class_course:
                q = '''
                    INSERT INTO eg_live_class_courses (origin_wl_id, l2_id, scheduler_user_id, course_name, description, lang_code, course_logo_mobile, orig_price, curr_price, active, date_created, course_start_date, course_end_date)
                    VALUES ($1, $2, $3, $4, $5, $6 ,$7, $8, $9 ,$10, $11, $12, NOW())
                    RETURNING ID
                    '''
                course_id = await connection.fetchval(q, *default_course_data)

                q = "UPDATE eg_zoom_scheduled_live_classes SET course_id = $1 WHERE origin_wl_id = $2 AND course_id IS NULL;"
                await connection.execute(q, course_id, default_course_data[0])
            print(">>> Added default courses for previous scheduled classes")

            q = "ALTER TABLE eg_zoom_scheduled_live_classes DROP COLUMN origin_wl_id;"
            await connection.execute(q)
            print(">>> Removed column origin_wl_id.")


if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
