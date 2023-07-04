import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado import escape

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
        q = '''
            SELECT DISTINCT CVM.course_id FROM eg_video_course_and_video_mapping AS CVM
            INNER JOIN eg_video_courses AS VC ON VC.id = CVM.course_id
            WHERE CVM.video_id IN (SELECT DISTINCT video_id FROM eg_video_course_and_video_mapping WHERE course_id = ANY($1::INT[]))
            AND VC.date_created > '06-26-2023';
            '''
        video_course_ids = await connection.fetch(q, [157,156,152,151,146,168,138,101,159,155,163,166,176,149,158,160,161,169,147,150,153,154])
        video_course_ids_list = [row['id'] for row in video_course_ids]

        q = "DELETE FROM eg_video_course_and_video_mapping WHERE course_id = $1;"
        await connection.executemany(q, video_course_ids_list)

        q = "DELETE FROM eg_video_courses WHERE ID = $1;"
        await connection.executemany(q, video_course_ids_list)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())