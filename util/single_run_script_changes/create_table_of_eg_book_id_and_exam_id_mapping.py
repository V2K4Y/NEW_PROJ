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
                CREATE TABLE eg_book_id_and_exam_id_mapping (
                    ID SERIAL NOT NULL,
                    book_id INTEGER NOT NULL,
                    exam_id INTEGER NOT NULL,
                    PRIMARY KEY (ID),
                    UNIQUE (book_id, exam_id),
                    FOREIGN KEY (book_id) REFERENCES eg_book_details(ID),
                    FOREIGN KEY (exam_id) REFERENCES eg_exams(ID)
                );
                '''
            await connection.execute(q)
            print(">> eg_book_id_and_exam_id_mapping Table Created Successfully!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())