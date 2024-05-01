import os, asyncpg, asyncio, csv
from dotenv import load_dotenv
from tornado import escape
from PIL import Image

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
BASE_URL = os.getenv('HOME_URL')

def getImageInfo(image_path):
    if not image_path:
        return None

    image_path = '../../%s' % image_path[1:]
    if os.path.exists(image_path):
        with Image.open(image_path) as img:
            width, height = img.size
            aspect_ratio = width / height
        return [(width, height), aspect_ratio]
    return None

async def main():
    live_class_image_data = []
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    async with pool.acquire() as connection:
        q = '''
            SELECT LCC.course_name, EX.exam_name, LCC.course_logo_desktop, LCC.course_logo_mobile
            FROM eg_live_class_courses AS LCC
            INNER JOIN eg_exams AS EX ON EX.ID = LCC.l2_id
            WHERE LCC.origin_wl_id = 1
            ORDER BY LCC.course_name, EX.exam_name;
            '''
        db_result_live_class_courses = await  connection.fetch(q)

        q = '''
            SELECT EVC.course_name, EX.exam_name, EVC.course_logo_desktop, EVC.course_logo_mobile
            FROM eg_video_courses AS EVC
            INNER JOIN eg_exams AS EX ON EX.ID = EVC.l2_id
            WHERE EVC.origin_wl_id = 1
            ORDER BY EVC.course_name, EX.exam_name;
            '''
        db_result_video_courses = await  connection.fetch(q)

        q = '''
            SELECT EEB.course_name, EX.exam_name, EEB.course_logo_desktop, EEB.course_logo_mobile
            FROM eg_ebook_courses AS EEB
            INNER JOIN eg_exams AS EX ON EX.ID = EEB.l2_id
            WHERE EEB.origin_wl_id = 1
            ORDER BY EEB.course_name, EX.exam_name;
            '''
        db_result_ebook_courses = await  connection.fetch(q)

    print("Collecting Live class Courses data ...")
    for live_class in db_result_live_class_courses:
        live_class_data = {
            'course_name' : live_class['course_name'],
            'exam_name' : live_class['exam_name'],
            'desktop_img_dimension': None,
            'mobile_img_dimension': None,
            'type': 'Live Class Course'
        }

        desktop_logo_dimension_and_ratio_live_class = getImageInfo(live_class['course_logo_desktop'])
        mobile_logo_dimension_and_ratio_live_class = getImageInfo(live_class['course_logo_mobile'])
        img_is_perfect_dimension_live_class = True
        if desktop_logo_dimension_and_ratio_live_class:
            if desktop_logo_dimension_and_ratio_live_class[1] != 2:
                live_class_data['desktop_img_dimension'] = desktop_logo_dimension_and_ratio_live_class[0]
                img_is_perfect_dimension_live_class = False

        if mobile_logo_dimension_and_ratio_live_class:
            if mobile_logo_dimension_and_ratio_live_class[1] != 2:
                live_class_data['mobile_img_dimension'] = mobile_logo_dimension_and_ratio_live_class[0]
                img_is_perfect_dimension_live_class = False

        if not img_is_perfect_dimension_live_class:
            live_class_image_data.append([live_class_data['course_name'], live_class_data['exam_name'], live_class_data['desktop_img_dimension'], live_class_data['mobile_img_dimension'], live_class_data['type']])

    print("Collecting Video Courses data ...")
    for video_course in db_result_video_courses:
        video_course_data = {
            'course_name' : video_course['course_name'],
            'exam_name' : video_course['exam_name'],
            'desktop_img_dimension' : None,
            'mobile_img_dimension' : None,
            'type': 'Video Course'
        }

        desktop_logo_dimension_and_ratio_video_course = getImageInfo(video_course['course_logo_desktop'])
        mobile_logo_dimension_and_ratio_video_course = getImageInfo(video_course['course_logo_mobile'])
        img_is_perfect_dimension_video_course = True
        if desktop_logo_dimension_and_ratio_video_course:
            if desktop_logo_dimension_and_ratio_video_course[1] != 2:
                video_course_data['desktop_img_dimension'] = desktop_logo_dimension_and_ratio_video_course[0]
                img_is_perfect_dimension_video_course = False

        if mobile_logo_dimension_and_ratio_video_course:
            if mobile_logo_dimension_and_ratio_video_course[1] != 2:
                video_course_data['mobile_img_dimension'] = mobile_logo_dimension_and_ratio_video_course[0]
                img_is_perfect_dimension_video_course = False

        if not img_is_perfect_dimension_video_course:
            live_class_image_data.append([video_course_data['course_name'], video_course_data['exam_name'], video_course_data['desktop_img_dimension'], video_course_data['mobile_img_dimension'], video_course_data['type']])

    print("Collecting E-Book Courses data ...")
    for ebook in db_result_ebook_courses:
        ebook_data = {
            'course_name' : ebook['course_name'],
            'exam_name' : ebook['exam_name'],
            'desktop_img_dimension' : None,
            'mobile_img_dimension' : None,
            'type': 'E-Book Course'
        }

        desktop_logo_dimension_and_ratio_ebook = getImageInfo(ebook['course_logo_desktop'])
        mobile_logo_dimension_and_ratio_ebook = getImageInfo(ebook['course_logo_mobile'])
        img_is_perfect_dimension_ebook_ = True
        if desktop_logo_dimension_and_ratio_ebook:
            if desktop_logo_dimension_and_ratio_ebook[1] != 2:
                ebook_data['desktop_img_dimension'] = desktop_logo_dimension_and_ratio_ebook[0]
                img_is_perfect_dimension_ebook_ = False

        if mobile_logo_dimension_and_ratio_ebook:
            if mobile_logo_dimension_and_ratio_ebook[1] != 2:
                ebook_data['mobile_img_dimension'] = mobile_logo_dimension_and_ratio_ebook[0]
                img_is_perfect_dimension_ebook_ = False

        if not img_is_perfect_dimension_ebook_:
            live_class_image_data.append([ebook_data['course_name'], ebook_data['exam_name'], ebook_data['desktop_img_dimension'], ebook_data['mobile_img_dimension'], ebook_data['type']])

    with open("all_wrong_image_dimension.csv", "w", newline="\n", encoding="utf-8") as csv_file:
        csv_writer = csv.writer(csv_file)
        csv_writer.writerow(("Course Name", "L2 Name", "Web Logo Dimension", "Mobile Logo Dimension", "Course Type"))
        csv_writer.writerows(live_class_image_data)

    print("Data collected for wronge image dimension!")

if __name__ == "__main__":
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())