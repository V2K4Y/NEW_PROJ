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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            
            q = '''
                CREATE TABLE eg_quizes (
                    ID SERIAL NOT NULL,
                    quiz_name VARCHAR(255) NOT NULL,
                    qdata TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    sect_data TEXT NOT NULL,
                    duration INTEGER NOT NULL,
                    l2_id INTEGER NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)
            print(">> eg_quizes table created")

            q = '''
                CREATE TABLE eg_quiz_meta (
                    ID INTEGER NOT NULL,
                    lang_supported VARCHAR(45) NOT NULL,
                    quiz_submitted_count INTEGER NOT NULL DEFAULT 0,
                    quiz_free BOOLEAN NOT NULL DEFAULT TRUE,
                    visibility NUMERIC(1) NOT NULL DEFAULT 9,
                    origin_wl_id INTEGER NOT NULL,
                    popularity INTEGER NOT NULL DEFAULT 0,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (ID) REFERENCES eg_quizes(ID),
                    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID)
                );
                '''
            await connection.execute(q)
            print(">> eg_quiz_meta table created")

            q = '''
                CREATE TABLE eg_quiz_used_question (
                    ID SERIAL NOT NULL,
                    l2_id INTEGER UNIQUE NOT NULL,
                    used_questions TEXT NOT NULL,
                    PRIMARY KEY(ID),
                    FOREIGN KEY(l2_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)
            print(">> eg_quiz_used_question table created")
    
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;"
        wl_clients = await connection.fetch(q)
    print('>> Aggregated data of wl_clients')
    
    batch_size = 100
    for wl_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[wl_idx : wl_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                for wlc in curr_batch_wl_clients:
                    print(">> Create local tables for: %s" % wlc['domain'])
                    
                    q = '''
                        CREATE TABLE eg_%s_quiz_session (
                            ID SERIAL NOT NULL,
                            user_id INTEGER NOT NULL,
                            quiz_id INTEGER NOT NULL,
                            quiz_token VARCHAR(255) NOT NULL,
                            date_created TIMESTAMP WITHOUT TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
                            PRIMARY KEY (ID),
                            FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
                            FOREIGN KEY (quiz_id) REFERENCES eg_quizes(ID)
                        );
                        ''' % (wlc['id'], wlc['id'])
                    await connection.execute(q)
                    print("  | eg_quiz_session table created")

                    q = '''
                        CREATE TABLE eg_%s_quiz_report (
                            ID SERIAL NOT NULL,
                            user_id INTEGER NOT NULL,
                            quiz_id INTEGER NOT NULL,
                            report_insight TEXT NOT NULL,
                            user_input_insight TEXT NOT NULL,
                            marks_scored NUMERIC(5, 2) NOT NULL,
                            time_taken INTEGER NOT NULL,
                            quiz_difficulty NUMERIC(1),
                            quiz_rating NUMERIC(1),
                            quiz_comment TEXT,
                            default_language VARCHAR(5) NOT NULL,
                            date_submitted TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                            PRIMARY KEY (ID),
                            FOREIGN KEY (user_id) REFERENCES eg_%s_users(ID),
                            FOREIGN KEY (quiz_id) REFERENCES eg_quizes(ID)
                        );
                        ''' % (wlc['id'], wlc['id'])
                    await connection.execute(q)
                    print("  | eg_quiz_report table created")

                    q = '''
                        CREATE TABLE eg_%s_quiz_ranker (
                            report_id INTEGER NOT NULL,
                            marks_scored NUMERIC(5, 2) NOT NULL,
                            time_taken INTEGER NOT NULL,
                            date_submitted TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                            PRIMARY KEY(report_id),
                            FOREIGN KEY (report_id) REFERENCES eg_%s_quiz_report(ID)
                        );
                        ''' % (wlc['id'], wlc['id'])
                    await connection.execute(q)
                    print("  | eg_quiz_ranker table created")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())