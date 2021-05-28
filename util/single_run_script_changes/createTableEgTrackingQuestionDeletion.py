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
                CREATE TABLE eg_tracking_question_deletion (
                    ID SERIAL NOT NULL,
                    l5_id INTEGER NOT NULL,
                    sec_id VARCHAR(255) NOT NULL,
                    q_id VARCHAR(255) NOT NULL,
                    que_index INTEGER NOT NULL,
                    que_topic_id INTEGER,
                    que_details TEXT NOT NULL,
                    user_id INTEGER NOT NULL,
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
                    FOREIGN KEY (que_topic_id) REFERENCES eg_global_question_tags(ID),
                    FOREIGN KEY (user_id) REFERENCES eg_1_users(ID)
                );
            '''
            await connection.execute(q)
    
    exit("Table eg_tracking_question_deletion created!")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
