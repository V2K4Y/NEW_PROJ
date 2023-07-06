from os import getenv
from os.path import dirname, join
from dotenv import load_dotenv
from tornado import escape
import asyncpg, asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    async with pool.acquire() as connection:
        q = '''
            SELECT SLC.ID, SLC.subject_id, LCC.description->>'subjects' AS subjects
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            WHERE LCC.description->>'subjects' <> '{}' AND subject_id IS NULL;
            '''
        db_result_subjects_data = await connection.fetch(q)
        missed_subjects_list = []
        for subject_data in db_result_subjects_data:
            subject_ids = list(escape.json_decode(subject_data['subjects']).keys())
            missed_subjects_list.append([subject_ids[0], subject_data['id']])
        async with connection.transaction():
            q = '''
                UPDATE eg_zoom_scheduled_live_classes 
                SET subject_id = $1 
                WHERE ID =$2;
                '''
            await connection.executemany(q, missed_subjects_list)

    print('Missed Subjects for Scheduled Live Class Updated!')

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
