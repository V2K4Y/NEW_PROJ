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
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                CREATE TABLE eg_global_question_tag_mapping (
                    ID SERIAL NOT NULL,
                    l5_id INTEGER NOT NULL,
                    sec_id VARCHAR(255) NOT NULL,
                    q_id VARCHAR(255) NOT NULL,
                    que_topic_id INTEGER NOT NULL,
                    lang_id INTEGER NOT NULL,
                    difficulty_level INTEGER DEFAULT NULL,
                    PRIMARY KEY (ID),
                    FOREIGN KEY (l5_id) REFERENCES eg_tests(ID),
                    FOREIGN KEY (que_topic_id) REFERENCES eg_global_question_tags(ID),
                    UNIQUE(l5_id, sec_id, q_id, lang_id)
                );
                '''
            await connection.execute(q)
        print(">>>>> Table Created")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
