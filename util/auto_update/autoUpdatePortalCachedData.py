'''
This utility is used to update below keys saved for all the clients:
    • total_tests                               : Total no of l5s are in each portal
    • total_exams                               : Total no of l2s are in each portal
    • total_question_attempted                  : Total no of total_attempted_questions attempted by users in each portal
    • trending_l2s                              : JSON stringify data of tranding l2s.
    • analytics_free_test_attempted_x_days      : JSON stringify data for "free test attempted" graph for x days
    • analytics_user_test_attempted_x_days      : JSON stringify data for "user test attempted" graph for x days
'''

from dotenv import load_dotenv
import asyncpg, asyncio, traceback
import os, json
from datetime import datetime, timedelta
from dateutil import tz
from tornado.web import escape
import time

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


# Number of days listed here is represented in days dropdown of wl_admin homepage graph.
WL_ADMIN_HOMEPAGE_GRAPH_DROPDOWN_DAYS = [1, 3, 7, 14, 30, 60, 90, 180, 365]
# Path to default "L2_exam" image which will be used if the "L2_exam_image_url" is not defined
DEFAULT_L2_IMAGE_PATH = '/static/images/default_exam.png'


def getCurrentTime():
    return datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))


def getDateUnitUsingDaysgap(days_gap, daterange_timestamp):
    '''
    Function to calculate nearest unit of date from days_gap.
    If days_gap is not explicitly passed it will be calculated from daterange_timestamp.
    daterange_timestamp is an array object that contains start_date at index 0 and end_date at index 1
    Unit of date, return by this function, is acceptable by date_trunc of postgresql. In other words date unit corresponds to postgresql standard format.
    '''
    if days_gap is None:
        days_gap = (daterange_timestamp[1] - daterange_timestamp[0]).days + 1

    if days_gap > 365:
        return 'year'
    elif days_gap > 31:
        return 'month'
    else: 
        return 'day'


def seo_transform(x):
    # Keeping only alphabets, numbers and space
    t1 = ''.join([i for i in x if i.isalnum() or i == ' ' or i == '/'])
    # Remove consecutive space
    t2 = ' '.join(t1.split())
    # (Converting space and '/' to '-') and (Converting overall to lowercase)
    t3 = t2.replace(' ', '-').replace('/', '-').lower()
    return t3


async def fetchL2Details(pool, wlc, limit, for_last_seven_days=False, escape_l2_ids=list()):
    # Get "l2_id", "l2_name", "total_attempted" and "image_url"
    
    escape_l2_ids.append(1937)  # Here we append 1937 l2_id in escape_l2_ids because we don't want to show this L2 ID in trending L2 List
    
    optional_q = []; optional_q_args = []
    if for_last_seven_days:
        q = "UR.date_submitted > NOW() - INTERVAL '7 DAYS'"
        optional_q.append(q)
    
    if len(escape_l2_ids) > 0:
        q = "L2.ID != ALL($%s::INT[])" % (len(optional_q_args) + 1)
        optional_q.append(q); optional_q_args.append(escape_l2_ids)

    # Merge the cases
    optional_q = ' AND '.join(optional_q)
    mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty

    async with pool.acquire() as connection:
        # Exam images will be taken from client table means exam subscription table if there is no image url then image url will be taken from global table eg_exams
        q = '''
            SELECT L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, COALESCE(LL2.image_url, L2.image_url) AS image_url, COUNT(1) AS attempted_count
            FROM eg_%s_user_report AS UR
            INNER JOIN eg_tests AS L5 ON L5.ID = UR.test_id
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
            INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
            %s
            GROUP BY L2.ID, LL2.ID
            ORDER BY attempted_count DESC LIMIT %s
            ''' % (wlc['id'], wlc['id'], wlc['id'], mod_optional_q, limit)
        l2s_data = await connection.fetch(q, *optional_q_args)

    l2s_formatted_data, l2_ids = [], []
    for L2 in l2s_data:
        single_l2 = {
            'name': L2['l2_name'],
            'attempted': L2['attempted_count'],
            'image': L2['image_url'] if L2['image_url'] else DEFAULT_L2_IMAGE_PATH,
            'url': '/tests/%s/%s' % (L2['l2_id'], seo_transform(L2['l2_name']))
        }
        l2s_formatted_data.append(single_l2)
        l2_ids.append(L2['l2_id'])
    return (l2s_formatted_data, l2_ids)


async def main(client_id = None):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    where_condition = "WHERE ID = %s" % client_id if client_id else ''
    async with pool.acquire() as connection:
        q = "SELECT ID, domain FROM eg_whitelabel_clients %s ORDER BY ID;" % where_condition
        wl_clients = await connection.fetch(q)

        # Fetching Additional account 
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        additional_users_data = await connection.fetchval(q, 'additional_users')
        additional_users = [_['user_email'] for _ in escape.json_decode(additional_users_data)]

    CRON_ID = None
    cron_start_date = datetime.now().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID 
            FROM eg_cron_services 
            WHERE script_name = 'autoUpdatePortalCachedData.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

    async def updateData(connection, db_insert_update_data):
        q = '''
            INSERT INTO eg_cached_data_per_portal(origin_wl_id, key_name, key_value, last_update_date)
            VALUES($1, $2, $3, $4)
            ON CONFLICT (origin_wl_id, key_name)
            DO UPDATE SET key_value=$3, last_update_date=$4;
            '''
        await connection.executemany(q, db_insert_update_data)

    batch_size = 50
    for st_idx in range(0, len(wl_clients), batch_size):
        curr_batch_wl_clients = wl_clients[st_idx : st_idx + batch_size]

        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update cache for all the clients
                for wlc in curr_batch_wl_clients:
                    try:
                        print('Updating for client:', wlc['domain'])
                        allowed_origin_wl_ids = [1, wlc['id']]
                        allowed_visiblity = [9]
                        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                        show_in_review_tests = await connection.fetchval(q, 'ft_show_in_review_tests', wlc['id'])
                        if show_in_review_tests:
                            allowed_visiblity.append(7)
                        ######################################################################
                        # Metric 1: Get total L2 and L5 count for the client
                        q = "SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level = 2" % (wlc['id'])
                        total_exam_tests = await connection.fetchval(q)
                        
                        q = '''
                            SELECT L3T.tag_name_1, COUNT(ET.ID)
                            FROM eg_%s_section_subscription AS LL3
                            INNER JOIN eg_sections AS L4 ON L4.parent_id = LL3.ID
                            INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                            INNER JOIN eg_tests AS ET ON ET.section_ID = LL4.ID
                            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID AND ETM.visibility = ANY($1::INT[]) AND ETM.origin_wl_id = ANY($2::INT[])
                            INNER JOIN eg_l3_tag_name_mapping AS TNM ON TNM.l3_id = LL3.ID
                            INNER JOIN eg_l3_tags AS L3T ON L3T.ID = TNM.l3_tag_id
                            GROUP BY L3T.tag_name_1;
                            ''' % (wlc['id'], wlc['id'])
                        db_result_tag_wise_L3_count = await connection.fetch(q, allowed_visiblity, allowed_origin_wl_ids)
                        
                        q = '''
                            SELECT COUNT(EQ.ID)
                            FROM eg_quizes AS EQ
                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = EQ.l2_id
                            INNER JOIN eg_quiz_meta AS EQM ON EQ.ID = EQM.ID
                            WHERE EQM.visibility = 9;
                            ''' % wlc['id']
                        quizes_count = await connection.fetchval(q)
                        ######################################################################
                        # Metric 2: Calculate total_attempted_questions from attempted L5 insight
                        q = '''
                            SELECT L5.ID, L5.sect_data, COUNT(L5.ID) AS attempted_l5_count
                            FROM eg_tests as L5
                            INNER JOIN eg_%s_user_report AS EUR ON EUR.test_id = L5.ID
                            GROUP BY L5.ID
                            ''' % wlc['id']
                        attempted_L5_test_data = await connection.fetch(q)
                        total_attempted_questions = 0
                        for L5 in attempted_L5_test_data:
                            sect_data = json.loads(L5['sect_data'])
                            total_questions_in_L5 = sum(map(lambda x: x['q_count'], sect_data.values()))
                            total_attempted_questions += total_questions_in_L5 * L5['attempted_l5_count']

                        ######################################################################
                        # Metric 3: Get trending "l2_id", "l2_name", "total_attempted" and "image_url"
                        l2_limit = 12
                        trending_l2s_in_last_seven_days, trending_l2_ids = await fetchL2Details(pool, wlc, l2_limit, for_last_seven_days=True)
                        remaining_l2_limit = l2_limit - len(trending_l2s_in_last_seven_days)
                        remaining_trending_l2_ids = []
                        ######################################################################
                        # Aggregate keys for which data has been calculated, keys for homepage graph will be created dynamically according to `WL_ADMIN_HOMEPAGE_GRAPH_DROPDOWN_DAYS`
                        db_keys_data = {
                            'total_exams': str(total_exam_tests),
                            'total_tests': escape.json_encode(dict(db_result_tag_wise_L3_count) if db_result_tag_wise_L3_count else {}),
                            'total_question_attempted': str(total_attempted_questions),
                            'total_quizes_count' : str(quizes_count)
                        }

                        for days in WL_ADMIN_HOMEPAGE_GRAPH_DROPDOWN_DAYS:
                            # Idea of day start/end should follow the 12 am concept by local timezone instead of UTC
                            datetime_start = datetime.now(tz.gettz('Asia/Kolkata')).replace(hour=0, minute=0, second=0, microsecond=0)
                            if days == 1:                                 # CASE: Yesterday
                                datetime_end = datetime_start               # Today 12 am at local timezone
                                datetime_start -= timedelta(days=1)         # Yestartday 12 am at local timezone
                            else:
                                datetime_end = getCurrentTime()             # Now at UTC timezone
                                datetime_start -= timedelta(days=days)      # Any previous date at 12 am

                            ######################################################################
                            # Metric 4: Get free_test_attempted graph data for all dropdown days.
                            q = '''
                                SELECT L2.exam_name, XDA.device_name, COUNT(L2.ID) AS count
                                FROM eg_%s_user_report AS UR
                                INNER JOIN eg_%s_users AS EU ON EU.ID = UR.user_id
                                INNER JOIN eg_tests AS L5 ON L5.ID = UR.test_id
                                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                                INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                INNER JOIN eg_xda_devices AS XDA ON XDA.ID = EU.xda_device_id
                                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                                WHERE UR.date_submitted BETWEEN $1 AND $2 AND ETM.test_free=true
                                GROUP BY(L2.ID, XDA.ID);
                                ''' % (wlc['id'], wlc['id'], wlc['id'])

                            resp = await connection.fetch(q, datetime_start, datetime_end)
                            free_test_attempted_graph_data = [(_['exam_name'], _['device_name'], _['count']) for _ in resp]

                            ######################################################################
                            # Metric 5: Get user_test_attempted graph data for all dropdown days.
                            user_test_attempted_graph_data = dict()

                            q = '''
                                SELECT MIN(date_submitted) AS from_date, MAX(date_submitted) AS to_date
                                FROM eg_%s_user_report
                                WHERE date_submitted BETWEEN $1 AND $2;
                                ''' % wlc['id']
                            res = await connection.fetchrow(q, datetime_start, datetime_end)
                            if res['from_date'] and res['to_date']:
                                # Get data in required timeframe
                                date_unit = getDateUnitUsingDaysgap(None, [res['from_date'], res['to_date']])
                                q = '''
                                    SELECT L1.exam_name AS L1_name, L2.exam_name AS L2_name, DATE_TRUNC('%s', UR.date_submitted at time zone '-05:30')::TEXT AS truncated_date, COUNT(1)
                                    FROM eg_%s_user_report AS UR
                                    INNER JOIN eg_tests AS L5 ON L5.ID = UR.test_id
                                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                                    WHERE UR.date_submitted BETWEEN $1 AND $2
                                    GROUP BY L1.ID, L2.ID, truncated_date
                                    ORDER BY truncated_date;
                                    ''' % (date_unit, wlc['id'], wlc['id'])

                                resp = await connection.fetch(q, res['from_date'], res['to_date'])
                                user_test_attempted_graph_data['data'] = [(_['l1_name'], _['l2_name'], _['truncated_date'], _['count']) for _ in resp]
                                user_test_attempted_graph_data['date_unit'] = date_unit

                            ######################################################################
                            # METRIC 6 : Get free ebook reading graph data for all dropdown days.
                            q = '''
                                SELECT L2.ID, L2.exam_name, XDA.device_name, Count(L2.ID) As count
                                FROM eg_ebook_courses AS EBC
                                INNER JOIN eg_exams AS L2 ON L2.ID = EBC.l2_id
                                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                INNER JOIN eg_ebook_course_and_ebook_mapping AS EBCM ON EBCM.course_id = EBC.ID
                                INNER JOIN eg_dropbox_ebook_analytics AS EBDA ON EBDA.ebook_id = EBCM.ebook_id
                                INNER JOIN eg_xda_devices AS XDA ON XDA.ID = EBDA.xda_device_id
                                WHERE EBDA.origin_wl_id = $1 AND EBDA.date_created BETWEEN $2 AND $3 AND EBCM.is_free = $4
                                GROUP BY(L2.ID, XDA.ID);
                                ''' % wlc['id']
                            db_result_free_ebook_reading_data = await connection.fetch(q, wlc['id'], datetime_start, datetime_end, True)
                            free_ebook_reading_graph_data = [(_['exam_name'], _['device_name'], _['count']) for _ in db_result_free_ebook_reading_data]
                            if (days == 7):
                                remaining_trending_l2_ids.extend([(_['id']) for _ in db_result_free_ebook_reading_data])
                            ######################################################################
                            # METRIC 7 : Get free video play graph data for all dropdown days.
                            q = '''
                                SELECT L2.ID, L2.exam_name, XDA.device_name, Count(L2.ID) As count
                                FROM eg_dropbox_video_play_analytics AS EVPA
                                INNER JOIN eg_video_courses_dropbox_videos AS EVCDV ON EVCDV.ID = EVPA.video_id
                                INNER JOIN eg_video_course_and_video_mapping AS EVCVM ON EVCVM.video_id = EVPA.video_id
                                INNER JOIN eg_video_courses AS EVC ON EVC.ID = EVCVM.course_id 
                                INNER JOIN eg_exams AS L2 ON L2.ID = EVC.l2_id
                                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                INNER JOIN eg_%s_users AS EU ON EU.ID = EVPA.user_id
                                INNER JOIN eg_xda_devices AS XDA ON XDA.ID = EU.xda_device_id
                                WHERE EVPA.origin_wl_id = $1 AND EVPA.date_created BETWEEN $2 AND $3 AND EVCVM.is_free = $4
                                GROUP BY(L2.ID, XDA.ID);
                                ''' % (wlc['id'], wlc['id'])
                            db_result_free_video_play_data = await connection.fetch(q, wlc['id'], datetime_start, datetime_end, True)
                            free_video_play_graph_data = [(_['exam_name'], _['device_name'], _['count']) for _ in db_result_free_video_play_data]
                            if (days == 7):
                                remaining_trending_l2_ids.extend([_['id'] for _ in db_result_free_video_play_data])
                            ######################################################################
                            # METRIC 8 : Get free video play graph data for all dropdown days.
                            q = '''
                                SELECT L2.ID, L2.exam_name, XDA.device_name, Count(L2.ID) As count
                                FROM eg_zoom_scheduled_class_attendee_data AS EZSCAD
                                INNER JOIN eg_zoom_scheduled_live_classes AS EZSLC ON EZSLC.ID = EZSCAD.zoom_schedule_id
                                INNER JOIN eg_live_class_courses AS ELCC ON ELCC.ID = EZSLC.course_id
                                INNER JOIN eg_exams AS L2 ON L2.ID = ELCC.l2_id
                                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                INNER JOIN eg_%s_users AS EU ON EU.ID = EZSCAD.attendee_user_id
                                INNER JOIN eg_xda_devices AS XDA ON XDA.ID = EU.xda_device_id
                                WHERE ELCC.origin_wl_id = $1 AND EZSCAD.date_created BETWEEN $2 AND $3 AND EZSLC.is_free = $4
                                GROUP BY(L2.ID, XDA.ID);
                                ''' % (wlc['id'], wlc['id'])
                            db_result_free_attended_live_class_data = await connection.fetch(q, wlc['id'], datetime_start, datetime_end, True)
                            free_attended_live_class_graph_data = [(_['exam_name'], _['device_name'], _['count']) for _ in db_result_free_attended_live_class_data]
                            if (days == 7):
                                remaining_trending_l2_ids.extend([_['id'] for _ in db_result_free_attended_live_class_data])

                            # Aggregate data of free_test_attempted and user_test_attempted
                            db_keys_data['analytics_free_test_attempted_%s_days' % days] = escape.json_encode(free_test_attempted_graph_data)
                            db_keys_data['analytics_user_test_attempted_%s_days' % days] = escape.json_encode(user_test_attempted_graph_data)
                            db_keys_data['analytics_free_ebook_reading_%s_days' % days] = escape.json_encode(free_ebook_reading_graph_data)
                            db_keys_data['analytics_free_video_play_%s_days' % days] = escape.json_encode(free_video_play_graph_data)
                            db_keys_data['analytics_free_attended_live_class_%s_days' % days] = escape.json_encode(free_attended_live_class_graph_data)
                        
                        remaining_trending_l2_ids = set(remaining_trending_l2_ids)
                        courses_trending_l2_ids = set()
                        courses_trending_l2_ids = remaining_trending_l2_ids - set(trending_l2_ids)
                        courses_trending_l2_ids = list(courses_trending_l2_ids)

                        q = '''
                            SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, COALESCE(LL2.image_url, L2.image_url) AS image_url
                            FROM eg_exams AS L2
                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                            WHERE L2.ID = ANY($1::INT[]);
                            ''' % wlc['id']
                        db_result_l2_data = await connection.fetch(q, courses_trending_l2_ids[:remaining_l2_limit])
                        remaining_l2_limit -= len(db_result_l2_data)
                        courses_l2_formatted_data = []
                        for l2 in db_result_l2_data:
                            single_l2 = {
                                'name': l2['l2_name'],
                                'image': l2['image_url'] if l2['image_url'] else DEFAULT_L2_IMAGE_PATH,
                                'attempted': 1,
                                'url': '/tests/%s/%s' % (l2['id'], seo_transform(l2['l2_name']))
                            }
                            courses_l2_formatted_data.append(single_l2)
                        remaining_l2s_formatted_data, rem_trending_l2_ids = await fetchL2Details(pool, wlc, remaining_l2_limit, escape_l2_ids=(list(remaining_trending_l2_ids) + trending_l2_ids))
                        trending_l2s_formatted_data = [*trending_l2s_in_last_seven_days, *courses_l2_formatted_data, *remaining_l2s_formatted_data]
                        db_keys_data['trending_l2s'] = escape.json_encode(trending_l2s_formatted_data)

                        ######################################################################
                        # METRIC 9 : Get Products data count.
                        q = '''
                            SELECT meta_key FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                            '''
                        enabled_features_data = await connection.fetch(q, wlc['id'], ['ft_allow_video_course', 'ft_allow_e_library', 'ft_allow_live_classes'])
                        enabled_features = [ feature['meta_key'] for feature in enabled_features_data ]

                        products = dict()
                        if wlc['id'] == 1:
                                q = '''
                                    SELECT total_books.total_books_count, total_pi.total_pi_count
                                    FROM (SELECT COUNT(1) AS total_books_count FROM eg_book_details WHERE flipkart_pod_status = TRUE) AS total_books,
                                        (SELECT COUNT(1) AS total_pi_count FROM eg_personal_interview_packages WHERE active = TRUE) AS total_pi;
                                    '''
                                db_result_pi_and_books_count = await connection.fetchrow(q)
                                if db_result_pi_and_books_count['total_books_count'] > 0:
                                    products['total_books_count'] = db_result_pi_and_books_count['total_books_count']
                                if db_result_pi_and_books_count['total_pi_count'] > 0:
                                    products['total_pi_count'] = db_result_pi_and_books_count['total_pi_count']
                                    
                        optional_fields, optional_query =[], []
                        if 'ft_allow_video_course' in enabled_features:
                            optional_fields.append('x3.count as video_count')
                            optional_query.append('''(SELECT COUNT(*) AS count 
                                                        FROM (
                                                            SELECT ARRAY_AGG(video_id) 
                                                            FROM eg_video_courses AS VC
                                                            INNER JOIN eg_exams AS L2 ON L2.ID = VC.l2_id
                                                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                                            LEFT JOIN eg_video_course_and_video_mapping AS VCM ON VCM.course_id = VC.ID
                                                            WHERE VC.origin_wl_id = $1 AND VC.active = TRUE AND VCM.course_id IS NOT NULL
                                                            GROUP BY course_id
                                                        ) AS subquery
                                                        ) AS x3''' % wlc['id'])
                        
                            
                        if 'ft_allow_live_classes' in enabled_features:
                            optional_fields.append('x2.count as live_class_count')
                            optional_query.append(''' (SELECT COUNT(*) AS count 
                                                        FROM (
                                                            SELECT ARRAY_AGG(ZLM.ID) 
                                                            FROM eg_live_class_courses AS LCC
                                                            INNER JOIN eg_exams AS L2 ON L2.ID = LCC.l2_id
                                                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                                            LEFT JOIN eg_zoom_scheduled_live_classes AS ZLM ON ZLM.course_id = LCC.ID
                                                            WHERE LCC.origin_wl_id = $1 AND LCC.active = TRUE AND ZLM.course_id IS NOT NULL
                                                            GROUP BY course_id
                                                        ) AS subquery
                                                        ) AS x2''' % wlc['id'])

                                
                        if 'ft_allow_e_library' in enabled_features:
                            optional_fields.append('x1.count as ebook_count')
                            optional_query.append(''' (SELECT COUNT(*) AS count 
                                                        FROM (
                                                            SELECT ARRAY_AGG(ECM.ebook_id) 
                                                            FROM eg_ebook_courses AS EBC
                                                            INNER JOIN eg_exams AS L2 ON L2.ID = EBC.l2_id
                                                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                                                            LEFT JOIN eg_ebook_course_and_ebook_mapping AS ECM ON ECM.course_id = EBC.ID
                                                            WHERE EBC.origin_wl_id = $1 AND EBC.active = TRUE AND ECM.course_id IS NOT NULL
                                                            GROUP BY course_id
                                                        ) AS subquery
                                                        ) AS x1''' % wlc['id'])

                        if 'ft_allow_video_course' in enabled_features or 'ft_allow_live_classes' in enabled_features or 'ft_allow_e_library' in enabled_features:
                            optional_fields = ','.join(optional_fields)
                            optional_query = ','.join(optional_query)
                            q = '''
                                SELECT %s FROM
                                %s;
                            ''' %(optional_fields, optional_query)
                            db_result_courses_count = await connection.fetchrow(q, wlc['id'])
                    
                            # Check and assign counts to products
                            if db_result_courses_count:
                                db_result_courses_count = dict(db_result_courses_count)
                                if db_result_courses_count.get('video_count',0) > 0:
                                    products['total_video_courses'] = db_result_courses_count['video_count']
                                if db_result_courses_count.get('live_class_count',0) > 0:
                                    products['total_live_classes_courses'] = db_result_courses_count['live_class_count']
                                if db_result_courses_count.get('ebook_count',0) > 0:
                                    products['total_e_book_courses'] = db_result_courses_count['ebook_count']
                                
                        db_keys_data['products_count'] = escape.json_encode(products)
        
                        # INSERT / UPDATE values in database
                        current_update_time = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
                        db_insert_update_data = [(wlc['id'], key_name, key_value, current_update_time) for key_name, key_value in db_keys_data.items()]
                        
                        # Fetching total users from the eg_%s_users table excluding additional accounts.
                        q = '''
                            SELECT COUNT(1) AS total_users 
                            FROM eg_%s_users 
                            WHERE NOT user_email = ANY($1::TEXT[]);
                            ''' % client_id
                        total_users = await connection.fetchval(q, additional_users)

                        db_insert_update_data.append((client_id, 'total_users_count', str(total_users), datetime.utcnow()))

                        '''
                        Deadlocks sometimes happen in live. Since each DB query takes <10ms,
                        we wait 100ms before retry so other transactions can finish and free locks.
                        '''
                        try:
                            await updateData(connection, db_insert_update_data)
                        except asyncpg.DeadlockDetectedError:
                            await asyncio.sleep(0.1)
                            await updateData(connection, db_insert_update_data)
                    except Exception:
                        with open('errors_log_during_creation.txt', 'a') as file:
                            file.write("Error:%sClient ID: %s\nDate:%s\n\n\n" % (traceback.format_exc(), wlc['id'], datetime.now()))

    async with pool.acquire() as connection:
        async with connection.transaction():           
            # Update the cron last run date
            q = '''
                INSERT INTO eg_cron_services_log (cron_id, date_created) 
                VALUES ($1, $2);
                '''
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())