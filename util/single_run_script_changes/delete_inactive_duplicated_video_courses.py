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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    priviledge_client_id = 1

    video_course_ids_to_delete, course_logo_path_lists = [], []
    async with pool.acquire() as connection:
        q = '''
            SELECT VC.ID, VC.course_name, VC.date_created, VC.l2_id
            FROM eg_video_courses AS VC
            INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
            INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
            WHERE VC.origin_wl_id = $1 AND VC.active IS NOT TRUE
            GROUP BY VC.ID
            ORDER BY VC.l2_id, VC.ID;
            '''
        db_result_original_priviledge_client_courses_having_duplication = await connection.fetch(q, priviledge_client_id)

        for db_row_original_course in db_result_original_priviledge_client_courses_having_duplication:
            # We have intentionally done a check on "l2_id" to prevent probability of 2 different cousrses having same date
            q = '''
                SELECT VC.ID AS video_course_id, VC.course_logo_desktop, VC.course_logo_mobile, VC.course_name, VC.origin_wl_id, ARRAY_AGG(DISTINCT CDV.origin_wl_id) AS vdo_origin_wl_id
                FROM eg_video_courses AS VC
                INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                WHERE VC.ID != $1 AND VC.date_created = $2 AND VC.l2_id = $3
                GROUP BY VC.ID
                ORDER BY VC.origin_wl_id;
                '''
            db_result_duplicated_courses = await connection.fetch(q, db_row_original_course['id'], db_row_original_course['date_created'], db_row_original_course['l2_id'])

            if not db_result_duplicated_courses:
                continue

            print(db_row_original_course)
            print('-'*100)
            for db_row_duplicated_course in db_result_duplicated_courses:
                print(db_row_duplicated_course)
                if db_row_duplicated_course['origin_wl_id'] in db_row_duplicated_course['vdo_origin_wl_id']:
                    print('Client added his video.')
                    continue

                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions
                    WHERE video_course_id = $1;
                    ''' % db_row_duplicated_course['origin_wl_id']
                total_txn_for_vdo_course = await connection.fetchval(q, db_row_duplicated_course['video_course_id'])
                if total_txn_for_vdo_course:
                    print(total_txn_for_vdo_course, 'txns availabel for this video course for client id', db_row_duplicated_course['origin_wl_id'])
                    continue

                video_course_ids_to_delete.append(db_row_duplicated_course['video_course_id'])
                course_logo_path_lists.append([db_row_duplicated_course['course_logo_desktop'], db_row_duplicated_course['course_logo_mobile']])
                print('Need to delete the video course')

            print('#'*100)

    batch_size = 100
    total_video_course_ids_to_delete = len(video_course_ids_to_delete)
    print('All Course Ids to be deleted:', video_course_ids_to_delete)
    print('All Course logo path to be deleted:', course_logo_path_lists)
    async with pool.acquire() as connection:
        async with connection.transaction():
            for row_idx in range(0, total_video_course_ids_to_delete, batch_size):
                curr_batch_rows = video_course_ids_to_delete[row_idx : row_idx + batch_size]
                print('Deleting course_ids:', curr_batch_rows)
                q = '''
                    DELETE FROM eg_video_course_and_video_mapping WHERE course_id = ANY($1::INT[]);
                    '''
                await connection.execute(q, video_course_ids_to_delete)
                q = '''
                    DELETE FROM eg_video_courses WHERE ID = ANY($1::INT[]);
                    '''
                await connection.execute(q, video_course_ids_to_delete)
                print('>> Deleted: %s/%s' % ( (row_idx+ len(curr_batch_rows)), total_video_course_ids_to_delete))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())