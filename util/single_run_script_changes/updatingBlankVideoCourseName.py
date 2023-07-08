import os, json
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
        q = "SELECT ID FROM eg_video_courses WHERE course_name = '';"
        db_result_video_course_ids = await connection.fetch(q)
       
    batch_size = 100
    total_video_course_ids = len(db_result_video_course_ids)
    total_video_course_ids_checked = 0
    for id_index in range(0, len(db_result_video_course_ids), batch_size):
        curr_batch_video_course_ids = [_['id'] for _ in db_result_video_course_ids[id_index : id_index + batch_size]]
        total_video_course_ids_checked += len(curr_batch_video_course_ids)
        print('Batch: %s/%s' % (total_video_course_ids_checked, total_video_course_ids))
        async with pool.acquire() as connection:
            q = '''
                SELECT DISTINCT CVM.video_id, VC.course_name FROM eg_video_course_and_video_mapping AS CVM
                INNER JOIN eg_video_courses AS VC ON VC.id = CVM.course_id
                WHERE CVM.video_id IN (SELECT DISTINCT video_id FROM eg_video_course_and_video_mapping WHERE course_id = ANY($1::INT[]))
                AND VC.origin_wl_id = 1
                ORDER BY CVM.video_id;
                '''
            video_course_data = await connection.fetch(q, curr_batch_video_course_ids)
            video_id_and_course_name_list = [[row['course_name'], row['video_id']] for row in video_course_data]

            async with connection.transaction():
                q = '''
                    UPDATE eg_video_courses AS VC SET course_name = $1
                    FROM eg_video_course_and_video_mapping AS VCM
                    WHERE VC.id = VCM.course_id AND VCM.video_id = $2 AND VC.course_name = '';
                    '''
                await connection.executemany(q, video_id_and_course_name_list)

    print(">>>>>>>> All blank name video courses are renamed")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())