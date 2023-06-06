# Internal libraries
import os
import asyncio
from tornado.web import escape

# External libraries
import asyncpg
import asyncio
import aiohttp
from dotenv import load_dotenv

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = 'postgres://%s:%s@%s:%s/%s' % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def sendNotificationToClassroom(pool, wl_client_id, live_class_course_id, notification_title, notification_body, eg_activity_code, extra_data=dict()):
    async with pool.acquire() as connection:
        q = '''
            SELECT ISKM.server_key AS fcm_server_key, FTM.fcm_token AS user_fcm_token
            FROM eg_%s_payment_transactions AS PT
            INNER JOIN eg_%s_user_fcm_token_mapping AS FTM ON FTM.user_id = PT.user_id
            INNER JOIN eg_fcm_project_id_server_key_mapping AS ISKM ON ISKM.fcm_project_id = FTM.fcm_project_id
            WHERE PT.live_class_course_id = $1;
            ''' % (wl_client_id, wl_client_id)
        db_result_data = await connection.fetch(q, live_class_course_id)
    if not db_result_data:
        print('>>> Failed to retrieve fcm_server_key and user_fcm_token from DataBase')
        return

    fcm_send_url = 'https://fcm.googleapis.com/fcm/send'
    async with aiohttp.ClientSession() as session:
        for db_result_user in db_result_data:
            headers = {
                'Authorization': "key=%s" % db_result_user['fcm_server_key'],
            }
            body = {
                "to": db_result_user['user_fcm_token'],
                "notification": {
                    "title": notification_title,
                    "body": notification_body,
                },
                "data": {
                    # This parameter decides a new set of event completely independent of any old architecture and its baggage.
                    "eg_notif_type": "eg_x",
                    # This is the code of activity (we are keeping codes instead of actual activity name in order to keep payload size less)
                    "eg_activity_code": eg_activity_code,
                    **extra_data
                }
            }
            await session.post(fcm_send_url, headers=headers, json=body)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    # Go via the DB to find out all classes scheduled 10-11 minutes from now
    async with pool.acquire() as connection:
        q = '''
            SELECT SLC.course_id AS course_id, SLC.lecture_name AS lecture_name, LCC.origin_wl_id AS origin_wl_id
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            WHERE SLC.meeting_scheduled_date 
            BETWEEN NOW() + INTERVAL '10 MIN' AND NOW() + INTERVAL '11 MIN';
            '''
        db_result_notification_targets = await connection.fetch(q)

    # For each of those class send a notification to each student
    if len(db_result_notification_targets):
        notification_title = '📢 Time to Study!'
        coroutines_to_await = []
        for course in db_result_notification_targets:
            notification_body = 'Class %s Scheduled 10 minutes from Now' % course['lecture_name']
            coroutines_to_await.append(sendNotificationToClassroom(pool, course['origin_wl_id'], course['course_id'], notification_title, notification_body, '1'))
        await asyncio.gather(*coroutines_to_await)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
