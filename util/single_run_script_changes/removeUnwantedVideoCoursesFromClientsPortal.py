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
        q = '''
            SELECT VC.origin_wl_id, ARRAY_AGG(DISTINCT VC.ID) AS course_id
            FROM eg_video_courses AS VC 
            INNER JOIN eg_video_course_and_video_mapping AS VCVM ON VCVM.course_id = VC.ID
            INNER JOIN eg_whitelabel_client_features AS WCF ON WCF.client_id = VC.origin_wl_id
            WHERE WCF.meta_key = $1 AND WCF.meta_value = $2 AND VC.origin_wl_id != $3
                AND VCVM.video_id IN (
                    SELECT video_id AS video_id FROM eg_video_course_and_video_mapping WHERE course_id = ANY($4::INT[])
                )
            GROUP BY VC.origin_wl_id
            ORDER BY VC.origin_wl_id;
            '''

        db_result_video_course_ids = await connection.fetch(q, 'ft_allow_video_course', '1', 1, [568, 570, 571, 582, 2219, 2269, 2477, 2494, 2498, 3491, 3497, 3545, 3546, 3547, 3548, 3769, 3770, 3773])
    video_course_ids_list = [[row['origin_wl_id'], row['course_id']] for row in db_result_video_course_ids]

    for origin_wl_id, video_course_ids in video_course_ids_list:
        print('Deleting for wl_id:', origin_wl_id)
        async with pool.acquire() as connection:
            q = '''
                SELECT DISTINCT video_course_id FROM eg_%s_payment_transactions
                WHERE video_course_id = ANY($1::INT[]);
                ''' % origin_wl_id
            db_result_payment_details = await connection.fetch(q, video_course_ids)
            payment_video_course_ids_list = [_['video_course_id'] for _ in db_result_payment_details]

            q = '''
                SELECT DISTINCT video_course_id FROM eg_%s_payment_temp_session
                WHERE video_course_id = ANY($1::INT[]);
                ''' % origin_wl_id
            db_result_temp_payment_details = await connection.fetch(q, video_course_ids)
            temp_payment_video_course_ids_list = [_['video_course_id'] for _ in db_result_temp_payment_details]

            filtered_video_course_ids_list = [id for id in video_course_ids if id not in payment_video_course_ids_list and id not in temp_payment_video_course_ids_list]

            async with connection.transaction():
                q = "DELETE FROM eg_video_course_and_video_mapping WHERE course_id = ANY($1::INT[]);"
                await connection.execute(q, filtered_video_course_ids_list)

                q = "DELETE FROM eg_video_courses WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, filtered_video_course_ids_list)

    print(">>>>>> All unwanted video courses are deleted from clients")
        
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())