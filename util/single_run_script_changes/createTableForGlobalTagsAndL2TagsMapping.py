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
    '''
    Create tables eg_global_question_tags and eg_l2_tags_mapping.
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_global_question_tags (
                    ID SERIAL NOT NULL,
                    tag_name VARCHAR(255) NOT NULL,
                    user_id INETGER NOT NULL REFERENCES eg_1_users(ID),
                    date_created TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC') NOT NULL,
                    PRIMARY KEY(ID),
                    UNIQUE (tag_name)
                );
                '''
            await connection.execute(q)
            print(">> Created table for global question tags.")

            q = '''
                CREATE TABLE eg_l2_id_global_question_tags_mapping (
                    ID SERIAL NOT NULL,
                    l2_id INTEGER NOT NULL,
                    que_tag_id INTEGER NOT NULL,
                    last_used_date TIMESTAMP WITH TIME ZONE,
                    PRIMARY KEY(ID),
                    UNIQUE (l2_id, que_tag_id),
                    FOREIGN KEY (que_tag_id) REFERENCES eg_global_question_tags(ID),
                    FOREIGN KEY (l2_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)
            print(">> Created table for l2 mapping.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
