import os, datetime
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape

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
            date = datetime.datetime.now(datetime.timezone.utc)
            l2_id = 1937 # L2 id of books which is used internally
            # creating 'All Live Class Coursess
            q = '''
                INSERT INTO eg_live_class_courses(course_name , description, origin_wl_id, scheduler_user_id, lang_code, l2_id, course_logo_mobile, orig_price, curr_price, course_start_date, course_end_date)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ID;
                '''
            all_live_class_course_id =  await connection.fetchval(q, 'All Live Class Courses', escape.json_encode({"subjects": {}, "about": ""}), 1, 1, 1, l2_id, "/", 0.00, 0.00, date, date)
            print("all_live_class_course_id >>", all_live_class_course_id)
            # creating 'All Video Courses'
            q = '''
                INSERT INTO eg_video_courses(course_name, origin_wl_id, user_id, l2_id, course_logo_mobile, orig_price, curr_price, date_created)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ID;
                '''
            all_video_course_id = await connection.fetchval(q, 'All Video Courses', 1, 1, l2_id, "/", 0.00, 0.00, date)
            print("all_video_course_id >>", all_video_course_id)
            # creating 'All Live Class Courses'
            q = '''
                INSERT INTO eg_ebook_courses(course_name, origin_wl_id, user_id, l2_id , course_logo_mobile, orig_price, curr_price, date_created)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ID;
                '''
            all_e_book_course_id = await connection.fetchval(q, 'All E-Library Courses', 1, 1, l2_id, "/", 0.00, 0.00, date)
            print("all_e_book_course_id >>", all_e_book_course_id)
    print(">> Courses are created")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())