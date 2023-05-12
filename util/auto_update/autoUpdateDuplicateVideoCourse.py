import os, shutil
from dotenv import load_dotenv
import asyncpg, asyncio
from datetime import datetime
from dateutil import tz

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


WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING = {
    'current_affair': 'current_affair_images',
    'offers': 'offer_images',
    'reports': 'pdf_reports',
    'firebase_notification': 'firebase_notification_images',
    'qc_screenshots': 'qc_screenshots',
    'emam_menu': 'exam_menu',
    'custom_html_pages': 'custom_html_pages',
    'login_signup_images': 'login_signup_images',
    'l2_exam_images': 'l2_exam_images',
    'crypt_cbc_private_key': 'cbc_private_key',
    'global_question_tag_article_images': 'global_question_tag_article_images',
    'book_quary': 'book_quary_image',
    'homepage_vertical_design': 'homepage_vertical_design',
    'dropbox_live_class_video': 'dropbox_live_class_video',
    'dropbox_uploaded_video': 'dropbox_uploaded_video',
    'video_course_images': 'video_course_images'
}

def getWhitelabelClientMediaLocation(category, eg_hosttable_prefix):
    eg_hosttable_prefix_hashed = eg_hosttable_prefix + 251994        # We add a random number offset to prevent exposing original client id in URL
    media_folder_name = WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING.get(category)
    if media_folder_name:
        directory_location = "%s/%s/%s" % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed, media_folder_name)
        return directory_location
    else:
        return None

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    priviledge_client_id = 1
    path_prefix = '../..'
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateDuplicateVideoCourse.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return 

        q = "SELECT client_id, meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id IN (SELECT client_id FROM eg_whitelabel_client_features WHERE meta_key = $2);"
        db_response_client_video_course_code = await connection.fetch(q,'ft_allow_video_course', 'ft_duplicate_video_course')
        duplicate_client_course_records = [
            {
                'duplicate_course_name_keyword': '%(Client-Duplicate)%',
                'target_client_ids_to_duplicate_new_courses':[]
            },
            {
                'duplicate_course_name_keyword': '%(School-Duplicate)%',
                'target_client_ids_to_duplicate_new_courses':[]
            }
        ]

        # TASK 1: Push newly created videos in existing duplicate courses
        for db_row_video_course_code in db_response_client_video_course_code:
            if db_row_video_course_code['meta_value'] == '1':
                duplicate_client_course_records[0]['target_client_ids_to_duplicate_new_courses'].append(db_row_video_course_code['client_id'])
            else:
                duplicate_client_course_records[1]['target_client_ids_to_duplicate_new_courses'].append(db_row_video_course_code['client_id'])
    commit_changes = True

    db_add_new_video_in_existing_duplicate_courses, db_update_duplicated_course_banners = [], []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT VC.ID, VC.course_name, VC.origin_wl_id, VC.course_logo_mobile, VC.date_created, VC.l2_id, ARRAY_AGG(CVM.ID) AS cvm_ids, ARRAY_AGG(CVM.video_id) AS video_ids, ARRAY_AGG(CVM.is_free) AS is_free_array, ARRAY_AGG(CDV.video_name) AS video_id_names
                FROM eg_video_courses AS VC
                INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                WHERE VC.date_created IN (
                    SELECT VC.date_created
                    FROM eg_video_courses AS VC
                    GROUP BY VC.date_created
                    HAVING COUNT(1) > 1
                ) AND VC.origin_wl_id = $1
                GROUP BY VC.ID;
                '''
            db_result_original_priviledge_client_courses_having_duplication = await connection.fetch(q, priviledge_client_id)

            for db_row_original_course in db_result_original_priviledge_client_courses_having_duplication:
                # We have intentionally done a check on "l2_id" to prevent probability of 2 different cousrses having same date
                q = '''
                    SELECT VC.ID, VC.course_name, VC.origin_wl_id, VC.course_logo_mobile, ARRAY_AGG(CVM.video_id) AS video_ids
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    WHERE VC.ID != $1 AND VC.date_created = $2 AND VC.l2_id = $3
                    GROUP BY VC.ID
                    ORDER BY VC.origin_wl_id;
                    '''
                db_result_duplicated_courses = await connection.fetch(q, db_row_original_course['id'], db_row_original_course['date_created'], db_row_original_course['l2_id'])
                for db_row_duplicated_course in db_result_duplicated_courses:
                    # Check if there are any video ids in original course not present in duplicated course
                    temp_data_with_cvm_id, print_messages = [], []
                    for idx_original_video_id, video_id in enumerate(db_row_original_course['video_ids']):
                        if video_id not in db_row_duplicated_course['video_ids']:
                            print_messages.append("Copying video %s (%s)" % (repr(db_row_original_course['video_id_names'][idx_original_video_id]), video_id))
                            temp_data_with_cvm_id.append([db_row_original_course['cvm_ids'][idx_original_video_id], db_row_duplicated_course['id'], video_id, db_row_original_course['is_free_array'][idx_original_video_id]])
                    if print_messages:
                        print('>> %s new video needs to be added in course %s (%s, %s) --> %s (%s, %s)' % (len(temp_data_with_cvm_id), repr(db_row_original_course['course_name']), db_row_original_course['origin_wl_id'], db_row_original_course['id'], repr(db_row_duplicated_course['course_name']), db_row_duplicated_course['origin_wl_id'], db_row_duplicated_course['id']))
                        for msg in print_messages:
                            print('  |', msg)
                    # This sorting is needed so that we insert the videos in the same order in which they existed in the original video course
                    temp_data_with_cvm_id = [row[1:] for row in sorted(temp_data_with_cvm_id, key=lambda x: x[0])]
                    db_add_new_video_in_existing_duplicate_courses.extend(temp_data_with_cvm_id)

                    # Update the course images (Its being done only when content team changes a substantial number of banners. Otherwise it will end up updating the banners for cases when it has been manually changed by the end-user)
                    if commit_changes and 1:
                        # Copy the course image so that any deletions in the video course is not affecting the original course
                        directory_location = getWhitelabelClientMediaLocation("video_course_images", db_row_duplicated_course['origin_wl_id'])
                        new_course_logo_mobile = "/%s/%s" % (directory_location, os.path.basename(db_row_original_course['course_logo_mobile']))
                        reachable_path_new_course_logo_mobile = path_prefix + new_course_logo_mobile
                        reachable_path_original_course_logo_mobile = path_prefix + db_row_original_course['course_logo_mobile']
                        reachable_path_existing_client_course_logo_mobile = path_prefix + db_row_duplicated_course['course_logo_mobile']
                        if os.path.exists(reachable_path_existing_client_course_logo_mobile):
                            print('      | Deleting old course image:', reachable_path_existing_client_course_logo_mobile)
                            os.remove(reachable_path_existing_client_course_logo_mobile)
                        print('      | Copying original course image:', reachable_path_original_course_logo_mobile, '-->', reachable_path_new_course_logo_mobile)
                        if not os.path.exists(os.path.dirname(reachable_path_new_course_logo_mobile)):
                            os.makedirs(os.path.dirname(reachable_path_new_course_logo_mobile))
                        shutil.copyfile(reachable_path_original_course_logo_mobile, reachable_path_new_course_logo_mobile)
                        db_update_duplicated_course_banners.append([new_course_logo_mobile, db_row_duplicated_course['id']])

            if commit_changes and len(db_update_duplicated_course_banners):
                q = "UPDATE eg_video_courses SET course_logo_mobile = $1 WHERE ID = $2;"
                await connection.executemany(q, db_update_duplicated_course_banners)

            if commit_changes and len(db_add_new_video_in_existing_duplicate_courses):
                q = "INSERT INTO eg_video_course_and_video_mapping(course_id, video_id, is_free) VALUES($1, $2, $3);"
                await connection.executemany(q, db_add_new_video_in_existing_duplicate_courses)

    
    # TASK 2: Duplicate animated courses that were not duplicated (These courses didn't exist when previous course duplication script was run)
    async with pool.acquire() as connection:
        async with connection.transaction():
            for individual_record in duplicate_client_course_records:
                target_client_ids_to_duplicate_new_courses = individual_record['target_client_ids_to_duplicate_new_courses']
                duplicate_course_name_keyword = individual_record['duplicate_course_name_keyword']
                for new_origin_wl_id in target_client_ids_to_duplicate_new_courses:
                    q = '''
                        SELECT *
                        FROM eg_video_courses
                        WHERE origin_wl_id = $1 AND course_name LIKE $2 AND date_created NOT IN (
                            SELECT date_created
                            FROM eg_video_courses WHERE origin_wl_id = $3
                        )
                        ORDER BY ID;
                        '''
                    db_result_new_courses = await connection.fetch(q, priviledge_client_id, duplicate_course_name_keyword, new_origin_wl_id)
                    print('\n\n>> Processing client id:', new_origin_wl_id)
                    print('  | Total courses to duplicate:', len(db_result_new_courses))

                    for db_course in db_result_new_courses:
                        print('    > Processing course %s (%s)' % (repr(db_course['course_name']), db_course['id']))
                        # Get data for the new user id after copying video
                        q = "SELECT user_email, user_phone FROM eg_%s_users WHERE ID = $1;" % db_course['origin_wl_id']
                        db_result_original_user = await connection.fetchrow(q, db_course['user_id'])
                        q = "SELECT ID FROM eg_%s_users WHERE user_email = $1 OR user_phone = $2;" % new_origin_wl_id
                        new_user_id = await connection.fetchval(q, db_result_original_user['user_email'], db_result_original_user['user_phone'])
                        if new_user_id is None:
                            new_user_id = 1

                        print('      | Mapping user id', db_course['user_id'], '-->', new_user_id)

                        # Copy the course image so that any deletions in the video course is not affecting the original course
                        directory_location = getWhitelabelClientMediaLocation("video_course_images", new_origin_wl_id)
                        new_course_logo_mobile = "/%s/%s" % (directory_location, os.path.basename(db_course['course_logo_mobile']))
                        reachable_path_new_course_logo_mobile = path_prefix + new_course_logo_mobile
                        reachable_path_existing_course_logo_mobile = path_prefix + db_course['course_logo_mobile']
                        print('      | Copying mobile image', reachable_path_existing_course_logo_mobile, '-->', reachable_path_new_course_logo_mobile)

                        if commit_changes:
                            if not os.path.exists(os.path.dirname(reachable_path_new_course_logo_mobile)):
                                os.makedirs(os.path.dirname(reachable_path_new_course_logo_mobile))
                            shutil.copyfile(reachable_path_existing_course_logo_mobile, reachable_path_new_course_logo_mobile)

                        # Add course in "eg_video_courses"
                        cleaned_course_name = db_course['course_name'].replace(duplicate_course_name_keyword[1:-1], "").strip()
                        q = '''
                            INSERT INTO eg_video_courses(origin_wl_id, user_id, l2_id, course_name, course_logo_desktop, course_logo_mobile, orig_price, curr_price, active, date_created)
                            VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                            RETURNING ID;
                            '''
                        print('      | q   :', q)
                        print('      | args:', (new_origin_wl_id, new_user_id, db_course['l2_id'], cleaned_course_name, db_course['course_logo_desktop'], new_course_logo_mobile, db_course['orig_price'], db_course['curr_price'], True, db_course['date_created'], '\n'))
                        if commit_changes:
                            new_course_id = await connection.fetchval(q, new_origin_wl_id, new_user_id, db_course['l2_id'], cleaned_course_name, db_course['course_logo_desktop'], new_course_logo_mobile, db_course['orig_price'], db_course['curr_price'], True, db_course['date_created'])
                            # Add video mapping in "eg_video_course_and_video_mapping"
                            q = "SELECT video_id, is_free FROM eg_video_course_and_video_mapping WHERE course_id = $1 ORDER BY ID;"
                            db_result_video_mapping = await connection.fetch(q, db_course['id'])
                            q = '''
                                INSERT INTO eg_video_course_and_video_mapping(course_id, video_id, is_free)
                                VALUES($1, $2, $3)
                                '''
                            await connection.executemany(q, [[new_course_id, row['video_id'], row['is_free']] for row in db_result_video_mapping])
                            # Mark the videos in "eg_video_courses_dropbox_videos" to be shareable on other domains
                            q = "UPDATE eg_video_courses_dropbox_videos SET share_with_other_domains = TRUE WHERE ID = ANY($1::INT[]);"
                            await connection.execute(q, [row['video_id'] for row in db_result_video_mapping])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
