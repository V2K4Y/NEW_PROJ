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

# Complete list refer to setting.py
WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING = {
    'video_course_images': 'video_course_images',
    'ebook_course_images': 'ebook_course_images'
}

def getWhitelabelClientMediaLocation(category, eg_hosttable_prefix):
    eg_hosttable_prefix_hashed = eg_hosttable_prefix + 251994        # We add a random number offset to prevent exposing original client id in URL
    media_folder_name = WHITELABEL_CLIENT_MEDIA_TYPES_FOLDER_NAME_MAPPING.get(category)
    if media_folder_name:
        directory_location = "%s/%s/%s" % (os.getenv('WHITELABEL_CLIENT_MEDIA_PATH'), eg_hosttable_prefix_hashed, media_folder_name)
        return directory_location
    else:
        return None
 
def dublicateCourseBannerImage(client_id, original_image, image_type, client_image = None, is_e_libarary = None):
    path_prefix = '../..'
    category = "ebook_course_images" if is_e_libarary else "video_course_images"
    directory_location = getWhitelabelClientMediaLocation(category, client_id)
    new_course_logo = "/%s/%s" % (directory_location, os.path.basename(original_image))
    reachable_path_new_course_logo = path_prefix + new_course_logo
    reachable_path_original_course_logo = path_prefix + original_image
    if client_image:
        reachable_path_existing_client_course_logo = path_prefix + client_image
        if os.path.exists(reachable_path_existing_client_course_logo):
            print('      | Deleting old course %s image:' % image_type, reachable_path_existing_client_course_logo)
            os.remove(reachable_path_existing_client_course_logo)
    print('      | Copying original course %s image:' % image_type, reachable_path_original_course_logo, '-->', reachable_path_new_course_logo)
    if not os.path.exists(os.path.dirname(reachable_path_new_course_logo)):
        os.makedirs(os.path.dirname(reachable_path_new_course_logo))
    shutil.copyfile(reachable_path_original_course_logo, reachable_path_new_course_logo)
    return new_course_logo

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    priviledge_client_id = 1
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoUpdateDuplicateVideoCourseOrELibrary.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return 

    commit_changes = True

    # Update Video couses changes of client duplicated video_courses
    db_add_new_video_in_existing_duplicate_courses, db_update_duplicated_course_banners = [], []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT VC.ID, VC.course_name, VC.origin_wl_id, VC.course_logo_mobile, VC.date_created, VC.l2_id, ARRAY_AGG(CVM.ID) AS cvm_ids, ARRAY_AGG(CVM.video_id) AS video_ids, ARRAY_AGG(CVM.is_free) AS is_free_array, ARRAY_AGG(CDV.video_name) AS video_id_names, VC.course_logo_desktop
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
                    SELECT VC.ID, VC.course_name, VC.origin_wl_id, VC.course_logo_mobile, ARRAY_AGG(CVM.video_id) AS video_ids, VC.course_logo_desktop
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
                        new_course_logo_desktop = dublicateCourseBannerImage(db_row_duplicated_course['origin_wl_id'], db_row_original_course['course_logo_desktop'], 'desktop', db_row_duplicated_course['course_logo_desktop']) if db_row_original_course['course_logo_desktop'] else None
                        new_course_logo_mobile = dublicateCourseBannerImage(db_row_duplicated_course['origin_wl_id'], db_row_original_course['course_logo_mobile'], 'mobile', db_row_duplicated_course['course_logo_mobile'])
                        db_update_duplicated_course_banners.append([new_course_logo_mobile, new_course_logo_desktop, db_row_duplicated_course['id']])

            if commit_changes and len(db_update_duplicated_course_banners):
                q = "UPDATE eg_video_courses SET course_logo_mobile = $1, course_logo_desktop = $2 WHERE ID = $3;"
                await connection.executemany(q, db_update_duplicated_course_banners)

            if commit_changes and len(db_add_new_video_in_existing_duplicate_courses):
                q = "INSERT INTO eg_video_course_and_video_mapping(course_id, video_id, is_free) VALUES($1, $2, $3);"
                await connection.executemany(q, db_add_new_video_in_existing_duplicate_courses)

    # Update E-Libraries changes of client duplicated ebook_courses
    db_add_new_ebook_in_existing_duplicate_courses, db_update_duplicated_course_banners = [], []
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT EC.ID, EC.course_name, EC.origin_wl_id, EC.course_logo_mobile, EC.date_created, EC.l2_id, ARRAY_AGG(CEM.ID) AS cem_ids, ARRAY_AGG(CEM.ebook_id) AS ebook_ids, ARRAY_AGG(CEM.is_free) AS is_free_array, ARRAY_AGG(CDV.ebook_name) AS ebook_id_names, EC.course_logo_desktop
                FROM eg_ebook_courses AS EC
                INNER JOIN eg_ebook_course_and_ebook_mapping AS CEM ON CEM.course_id = EC.ID
                INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDV ON CDV.ID = CEM.ebook_id
                WHERE EC.date_created IN (
                    SELECT EC.date_created
                    FROM eg_ebook_courses AS EC
                    GROUP BY EC.date_created
                    HAVING COUNT(1) > 1
                ) AND EC.origin_wl_id = $1
                GROUP BY EC.ID;
                '''
            db_result_original_priviledge_client_courses_having_duplication = await connection.fetch(q, priviledge_client_id)
            for db_row_original_course in db_result_original_priviledge_client_courses_having_duplication:
                # We have intentionally done a check on "l2_id" to prevent probability of 2 different cousrses having same date
                q = '''
                    SELECT EC.ID, EC.course_name, EC.origin_wl_id, EC.course_logo_mobile, ARRAY_AGG(CEM.ebook_id) AS ebook_ids, EC.course_logo_desktop
                    FROM eg_ebook_courses AS EC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEM ON CEM.course_id = EC.ID
                    WHERE EC.ID != $1 AND EC.date_created = $2 AND EC.l2_id = $3
                    GROUP BY EC.ID
                    ORDER BY EC.origin_wl_id;
                    '''
                db_result_duplicated_courses = await connection.fetch(q, db_row_original_course['id'], db_row_original_course['date_created'], db_row_original_course['l2_id'])
                for db_row_duplicated_course in db_result_duplicated_courses:
                    # Check if there are any ebook ids in original course not present in duplicated course
                    temp_data_with_cem_id, print_messages = [], []
                    for idx_original_ebook_id, ebook_id in enumerate(db_row_original_course['ebook_ids']):
                        if ebook_id not in db_row_duplicated_course['ebook_ids']:
                            print_messages.append("Copying ebook %s (%s)" % (repr(db_row_original_course['ebook_id_names'][idx_original_ebook_id]), ebook_id))
                            temp_data_with_cem_id.append([db_row_original_course['cem_ids'][idx_original_ebook_id], db_row_duplicated_course['id'], ebook_id, db_row_original_course['is_free_array'][idx_original_ebook_id]])
                    if print_messages:
                        print('>> %s new ebook needs to be added in course %s (%s, %s) --> %s (%s, %s)' % (len(temp_data_with_cem_id), repr(db_row_original_course['course_name']), db_row_original_course['origin_wl_id'], db_row_original_course['id'], repr(db_row_duplicated_course['course_name']), db_row_duplicated_course['origin_wl_id'], db_row_duplicated_course['id']))
                        for msg in print_messages:
                            print('  |', msg)
                    # This sorting is needed so that we insert the ebooks in the same order in which they existed in the original ebook course
                    temp_data_with_cem_id = [row[1:] for row in sorted(temp_data_with_cem_id, key=lambda x: x[0])]
                    db_add_new_ebook_in_existing_duplicate_courses.extend(temp_data_with_cem_id)

                    # Update the course images (Its being done only when content team changes a substantial number of banners. Otherwise it will end up updating the banners for cases when it has been manually changed by the end-user)
                    if commit_changes and 1:
                        # Copy the course image so that any deletions in the ebook course is not affecting the original course
                        new_course_logo_desktop = dublicateCourseBannerImage(db_row_duplicated_course['origin_wl_id'], db_row_original_course['course_logo_desktop'], 'desktop', db_row_duplicated_course['course_logo_desktop'], True) if db_row_original_course['course_logo_desktop'] else None
                        new_course_logo_mobile = dublicateCourseBannerImage(db_row_duplicated_course['origin_wl_id'], db_row_original_course['course_logo_mobile'], 'mobile', db_row_duplicated_course['course_logo_mobile'], True)
                        db_update_duplicated_course_banners.append([new_course_logo_mobile, new_course_logo_desktop, db_row_duplicated_course['id']])

            if commit_changes and len(db_update_duplicated_course_banners):
                q = "UPDATE eg_ebook_courses SET course_logo_mobile = $1, course_logo_desktop = $2 WHERE ID = $3;"
                await connection.executemany(q, db_update_duplicated_course_banners)

            if commit_changes and len(db_add_new_ebook_in_existing_duplicate_courses):
                q = "INSERT INTO eg_ebook_course_and_ebook_mapping(course_id, ebook_id, is_free) VALUES($1, $2, $3);"
                await connection.executemany(q, db_add_new_ebook_in_existing_duplicate_courses)

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
