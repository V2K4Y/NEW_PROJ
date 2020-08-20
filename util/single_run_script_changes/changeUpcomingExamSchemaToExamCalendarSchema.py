import os
import asyncpg, asyncio
from dotenv import load_dotenv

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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # DROP eg_global_tracking_upcoming_exams
            q = "DROP TABLE eg_global_tracking_upcoming_exams;"
            await connection.execute(q)

            # DROP eg_analytics_upcoming_exams
            q = "DROP TABLE eg_analytics_upcoming_exams;"
            await connection.execute(q)

            # CREATE eg_exams_calendar
            q = '''
                CREATE TABLE eg_exams_calendar (
                    ID SERIAL NOT NULL,
                    l2_id INTEGER NOT NULL,
                    date_start TIMESTAMP WITH TIME ZONE NOT NULL,
                    date_end TIMESTAMP WITH TIME ZONE NOT NULL,
                    tentative_date BOOLEAN DEFAULT FALSE NOT NULL,
                    reference_url TEXT,
                    PRIMARY KEY (ID),
                    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)

            # CREATE eg_tracking_exams_calendar
            q = '''
                CREATE TABLE eg_tracking_exams_calendar (
                    ID SERIAL NOT NULL,
                    user_id INTEGER NOT NULL,
                    exam_id INTEGER NOT NULL,
                    date_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (exam_id) REFERENCES eg_exams_calendar (ID)
                );
                '''
            await connection.execute(q)

            # CREATE eg_tracking_exams_reordering
            q = '''
                CREATE TABLE eg_tracking_exams_reordering (
                    ID SERIAL NOT NULL,
                    user_id INTEGER NOT NULL,
                    exam_id INTEGER,
                    section_id INTEGER,
                    level INTEGER NOT NULL,
                    date_updated TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID),
                    FOREIGN KEY (section_id) REFERENCES eg_sections (ID),
                    FOREIGN KEY (exam_id) REFERENCES eg_exams (ID)
                );
                '''
            await connection.execute(q)

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())