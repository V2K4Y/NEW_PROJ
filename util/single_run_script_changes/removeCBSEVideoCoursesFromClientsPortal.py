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
            SELECT VC.origin_wl_id, ARRAY_AGG(VC.ID) AS course_id FROM eg_video_courses AS VC 
            INNER JOIN eg_whitelabel_client_features AS WCF ON WCF.client_id = VC.origin_wl_id
            WHERE VC.l2_id = ANY($1::INT[]) AND WCF.meta_key = $2 AND WCF.meta_value = $3 AND VC.origin_wl_id != $4
            GROUP BY VC.origin_wl_id
            ORDER BY VC.origin_wl_id;
            '''
        db_result_video_course_ids = await connection.fetch(q, [264,267,290,395,395,395,395,395,396,396,396,396,399,400,678,678,678,678,680,680,680,1627,2231,2248,2248], 'ft_allow_video_course', '1', 1)
    video_course_ids_list = {row['origin_wl_id']: row['course_id'] for row in db_result_video_course_ids}

    async with pool.acquire() as connection:
        async with connection.transaction():
            for origin_wl_id in video_course_ids_list:
                print('Deleting for wl_id:', origin_wl_id)
                q = '''
                    SELECT DISTINCT video_course_id FROM eg_%s_payment_transactions
                    WHERE video_course_id = ANY($1::INT[]);
                    ''' % origin_wl_id
                db_result_payment_details = await connection.fetch(q, video_course_ids_list[origin_wl_id])

                payment_video_course_ids_list = [_['video_course_id'] for _ in db_result_payment_details]
            
                filtered_video_course_ids_list = [id for id in video_course_ids_list[origin_wl_id] if id not in payment_video_course_ids_list]
        
                q = "DELETE FROM eg_video_course_and_video_mapping WHERE course_id = ANY($1::INT[]);"
                await connection.execute(q, filtered_video_course_ids_list)

                q = "DELETE FROM eg_video_courses WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, filtered_video_course_ids_list)
    print(">>>>>> All CBSE video courses are deleted from clients")
        
if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())