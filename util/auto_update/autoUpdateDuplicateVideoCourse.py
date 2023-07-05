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
                'course_ids': [
                    148, 162, 164, 165, 167, 170, 171, 172, 173, 174, 564, 565, 566, 568, 570, 571, 582, 695, 698,
                    714, 716, 832, 840, 848, 849, 855, 856, 857, 1130, 1131, 1132, 1135, 1136, 1137, 1138, 1139, 1140,
                    1141, 1144, 1145, 1146, 1147, 1153, 1156, 1158, 1365, 1366, 1367, 1481, 1482, 1486, 1499, 1500, 1502,
                    1505, 1509, 1514, 1543, 2219, 2269, 2477, 2494, 2498, 3292, 3491, 3497, 3545, 3546, 3547, 3548, 3769,
                    3770, 3773, 4386, 4537, 4607, 4677, 4678, 4822, 4823, 4824, 4826, 4833, 4837, 4838, 4839, 4841, 4842,
                    4843, 4983, 5270
                ],                                                                                                  # (Client-Duplicate)
                
                'target_client_ids_to_duplicate_new_courses':[]
            },
            {
                'course_ids': [
                    101, 138, 146, 147, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 163, 166, 168, 169,
                    176, 444, 446, 447, 449, 450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463, 464, 465,
                    466, 467, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477, 478, 479, 554, 555, 557, 558, 559, 560, 561,
                    562, 574, 575, 576, 577, 578, 579, 580, 581, 697, 700, 701, 702, 711, 835, 836, 837, 841, 842, 843, 844,
                    845, 846, 847, 850, 853, 854, 1155, 1157, 1159, 1306, 1307, 1348, 1349, 1350, 1351, 1352, 1353, 1354, 1355,
                    1356, 1357, 1358, 1359, 1360, 1363, 1364, 1487, 1488, 1489, 1490, 1491, 1492, 1493, 1494, 1495, 1496, 1497,
                    1498, 1501, 1504, 1506, 1510, 1511, 1515, 1516, 1517, 1518, 1519, 1520, 1521, 1522, 1523, 1524, 1526, 1527,
                    1528, 1530, 1531, 1532, 1533, 1534, 1535, 1536, 1540, 1548, 1549, 1553, 1555, 1556, 1557, 1561, 1562, 1565,
                    1568, 1571, 1574, 1575, 1576, 1579, 1580, 1583, 1584, 1586, 1587, 1589, 1590, 1591, 1592, 1593, 1594, 1596,
                    1597, 1598, 1599, 1600, 1601, 2186, 2187, 2188, 2189, 2190, 2191, 2192, 2193, 2195, 2196, 2197, 2198, 2199,
                    2200, 2201, 2202, 2203, 2204, 2205, 2206, 2207, 2208, 2209, 2210, 2211, 2212, 2213, 2214, 2215, 2216, 2217,
                    2218, 2223, 2224, 2225, 2226, 2227, 2228, 2229, 2232, 2233, 2234, 2235, 2236, 2237, 2238, 2239, 2240, 2241,
                    2242, 2243, 2244, 2245, 2246, 2248, 2249, 2250, 2251, 2253, 2254, 2255, 2256, 2257, 2258, 2259, 2260, 2261,
                    2262, 2264, 2265, 2266, 2267, 2268, 2270, 2271, 2272, 2463, 2464, 2465, 2466, 2467, 2468, 2469, 2470, 2471,
                    2472, 2473, 2474, 2475, 2476, 2478, 2479, 2480, 2482, 2483, 2484, 2485, 2486, 2487, 2488, 2489, 2490, 2491,
                    2493, 2495, 2497, 2499, 2500, 2501, 2502, 2503, 2504, 2505, 2506, 3036, 3037, 3040, 3285, 3286, 3287, 3288,
                    3290, 3291, 3293, 3295, 3296, 3297, 3298, 3299, 3300, 3301, 3302, 3303, 3304, 3305, 3306, 3307, 3308, 3309,
                    3310, 3311, 3312, 3313, 3314, 3315, 3316, 3317, 3318, 3319, 3320, 3321, 3323, 3324, 3325, 3404, 3405, 3406,
                    3407, 3409, 3410, 3411, 3412, 3413, 3483, 3484, 3485, 3486, 3488, 3489, 3490, 3492, 3495, 3496, 3497, 3499,
                    3540, 3543, 3544, 3549, 3550, 3551, 3552, 3553, 3554, 3558, 3559, 3562, 3563, 3564, 3565, 3568, 3569, 3570,
                    3573, 3574, 3575, 3764, 3765, 3766, 3767, 3768, 3771, 3772, 3774, 3776, 3777, 3778, 3780, 3781, 3890, 3891,
                    3894, 3895, 3896, 4108, 4212, 4213, 4214, 4527, 4528, 5271, 5354, 5497, 5499, 5500, 5501, 5502, 5503, 5504,
                    5505, 5506, 5651, 5653, 5862, 5945, 5946, 5947, 5950, 5953, 5954, 5955, 6032, 6037, 6040, 6041, 6043, 6046,
                    6195, 6197, 6199, 6411, 6412, 6413, 6414, 6419, 6420, 6422, 6423, 6563, 6564, 6566, 6568, 6569, 6572
                ],                                                                                                       # (School-Duplicate)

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
                for new_origin_wl_id in target_client_ids_to_duplicate_new_courses:
                    q = '''
                        SELECT *
                        FROM eg_video_courses
                        WHERE origin_wl_id = $1 AND id = ANY($2::INT[]) AND date_created NOT IN (
                            SELECT date_created
                            FROM eg_video_courses WHERE origin_wl_id = $3
                        )
                        ORDER BY ID;
                        '''
                    db_result_new_courses = await connection.fetch(q, priviledge_client_id, individual_record['course_ids'], new_origin_wl_id)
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
                        cleaned_course_name = ""
                        if '(Client-Duplicate)' in db_course['course_name']:    
                            cleaned_course_name = db_course['course_name'].replace('(Client-Duplicate)', "").strip()
                        elif '(School-Duplicate)' in db_course['course_name']:
                            cleaned_course_name = db_course['course_name'].replace('(School-Duplicate)', "").strip()
                        else:
                            cleaned_course_name = db_course['course_name']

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
