# Internal libraries
import os
import asyncpg, asyncio, aiohttp
from tornado.web import escape
from datetime import datetime
from dateutil import tz
from dotenv import load_dotenv
# FCM
import google.auth.transport.requests
from google.oauth2 import service_account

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


async def sendNotificationToClassroom(pool, wl_client_id, live_class_course_ids, notification_title, notification_body, eg_activity_code, live_class_scheduler_user_ids, extra_data=dict()):
    async with pool.acquire() as connection:
        q = '''
            SELECT ISKM.server_key AS fcm_server_key, ARRAY_AGG(DISTINCT FTM.fcm_token) AS user_fcm_token
            FROM eg_%s_payment_transactions AS PT
            INNER JOIN eg_%s_user_fcm_token_mapping AS FTM ON FTM.user_id = PT.user_id
            INNER JOIN eg_fcm_project_id_server_key_mapping AS ISKM ON ISKM.fcm_project_id = FTM.fcm_project_id
            WHERE PT.live_class_course_id = ANY($1::INT[])
            GROUP BY ISKM.server_key;
            ''' % (wl_client_id, wl_client_id)
        db_result_fcm_data = await connection.fetch(q, live_class_course_ids)
        q = '''
            SELECT ISKM.server_key AS fcm_server_key, ARRAY_AGG(DISTINCT FTM.fcm_token) AS user_fcm_token
            FROM eg_%s_users AS UT
            INNER JOIN eg_%s_user_fcm_token_mapping AS FTM ON FTM.user_id = UT.id
            INNER JOIN eg_fcm_project_id_server_key_mapping AS ISKM ON ISKM.fcm_project_id = FTM.fcm_project_id
            WHERE UT.id = ANY($1::INT[])
            GROUP BY ISKM.server_key;
            ''' % (wl_client_id, wl_client_id)
        db_result_schedular_fcm_data = await connection.fetch(q, live_class_scheduler_user_ids)
        db_result_fcm_data += db_result_schedular_fcm_data
    if not db_result_fcm_data:
        return print('>>> Failed to retrieve fcm_server_key and user_fcm_token from DataBase')

    async with aiohttp.ClientSession() as session:
        for fcm_data in db_result_fcm_data:
            # Decide whether to use old server key or new server key based on whether we can successfully decode the server key or not
            old_server_key = True
            try:
                fcm_server_key_json = escape.json_decode(fcm_data['fcm_server_key'])
                old_server_key = False
            except ValueError:
                old_server_key = True

            if old_server_key:
                # Send notification via firebase
                fcm_send_url = 'https://fcm.googleapis.com/fcm/send'
                headers = {
                    'Authorization': 'key=%s' % fcm_data['fcm_server_key'],
                    'Content-Type': 'application/json'
                }
                for fcm_token in fcm_data['user_fcm_token']:
                    body = {
                        "to": fcm_token,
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
                    await session.post(fcm_send_url, headers=headers, data=body)
            elif not old_server_key:
                scopes = ["https://www.googleapis.com/auth/firebase.messaging"]

                def get_access_token(service_account_json_data):
                    # Reference- https://google-auth.readthedocs.io/en/stable/reference/google.oauth2.service_account.html
                    credentials = (
                        service_account.Credentials
                        .from_service_account_info(
                            service_account_json_data,
                            scopes=scopes
                        )
                    )
                    request = (
                        google.auth
                        .transport
                        .requests
                        .Request()
                    )
                    credentials.refresh(request)
                    return credentials.token

                # Send notification via firebase
                fcm_send_url = "https://fcm.googleapis.com/v1/projects/%s/messages:send" % fcm_server_key_json['project_id']
                headers = {
                    'Authorization': 'Bearer ' + get_access_token(fcm_server_key_json),
                    'Content-Type': 'application/json'
                }
                for fcm_token in fcm_data['user_fcm_token']:
                    body = {
                        "message": {
                            "token": fcm_token,
                            "notification": {
                                "title": notification_title,
                                "body": notification_body
                            },
                            "data": {
                                # This parameter decides a new set of event completely independent of any old architecture and its baggage.
                                "eg_notif_type": "eg_x",
                                # This is the code of activity (we are keeping codes instead of actual activity name in order to keep payload size less)
                                "eg_activity_code": eg_activity_code,
                                **extra_data
                            }
                        }
                    }
                    await session.post(fcm_send_url, headers=headers, json=body)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = '''
            SELECT ID FROM eg_cron_services
            WHERE script_name = 'autoUpdateStudentsForClassScheduledAfter10MinutesViaNotification.py';
            '''
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        # Go via the DB to find out all classes scheduled 10-11 minutes from now
        q = '''
            SELECT LCC.origin_wl_id AS origin_wl_id, ARRAY_AGG(SLC.course_id) as course_ids, ARRAY_AGG(SLC.scheduler_user_id) as scheduler_user_ids
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            WHERE SLC.meeting_scheduled_date 
            BETWEEN NOW() + INTERVAL '10 MIN' AND NOW() + INTERVAL '11 MIN' AND LCC.active IS TRUE
            GROUP BY LCC.origin_wl_id;
            '''
        db_result_notification_targets = await connection.fetch(q)

    # For each of those class send a notification to each student
    if len(db_result_notification_targets):
        notification_title = '📢 Live Class Reminder!'
        notification_body = 'Live Class Scheduled 10 minutes from Now.'
        coroutines_to_await = []
        for course in db_result_notification_targets:
            coroutines_to_await.append(sendNotificationToClassroom(pool, course['origin_wl_id'], course['course_ids'], notification_title, notification_body, '1', course['scheduler_user_ids']))
        await asyncio.gather(*coroutines_to_await)

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Update the cron last run date
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())
