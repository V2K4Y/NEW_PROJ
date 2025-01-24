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
    
    # staging ids are there
    all_courses_data = [['all_video_courses_id', '200615'], ['all_live_class_courses_id', '15316'], ['all_ebook_courses_id', '10622']]

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_general_configurations_data (meta_key, meta_value) VALUES ($1, $2);"
            await connection.executemany(q, all_courses_data)
    print(">> Data inserted successfully!!!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())