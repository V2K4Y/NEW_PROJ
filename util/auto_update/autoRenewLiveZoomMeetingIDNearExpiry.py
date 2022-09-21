# Internal libraries
import os
import asyncio
from datetime import datetime, timedelta

# External libraries
import jwt
from dateutil import tz
import asyncpg, asyncio, aiohttp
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


def getJWTToken(api_key, api_secret):
    payload = {
        "iss": api_key,
        "exp": 1496091964000
    }
    return jwt.encode(payload, api_secret, algorithm="HS256").decode("utf-8")


async def getNewMeetingDetails(jwt_token, lecture_name, schedule_date, duration_minutes):
    req_headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer %s' % jwt_token
    }
    req_body = {
        "type": 2,              # 2 implies "Scheduled Meeting"
        "topic": lecture_name,
        "timezone": "Asia/Calcutta",
        "start_time": schedule_date.astimezone(tz.gettz('Asia/Kolkata')).strftime("%Y-%m-%dT%H:%M:00"),
        "duration": duration_minutes,
        "default_password": True
    }
    url = "https://api.zoom.us/v2/users/me/meetings"
    async with aiohttp.ClientSession() as session:
        resp = await session.post(url, headers=req_headers, json=req_body)
        resp_json = await resp.json()
    return {
        'meeting_id': str(resp_json['id']),
        'password': resp_json['password'],
        'start_url': resp_json['start_url']
    }


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
    print('\n>> cron_start_date:', cron_start_date)

    MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW = int(os.getenv('MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW'))
    datetime_minimum_allowed = cron_start_date - timedelta(seconds=MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW)

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoRenewLiveZoomMeetingIDNearExpiry.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        '''
        In the below query we need to renew only the accounts described below:
            Condition: ZAP.is_account_paid IS NOT TRUE
            Reason   : Renew only the free accounts as the paid accounts don't have the 40 minute limit.

            Condition: SLC.host_join_time < $1 AND host_explicitly_ended_meeting IS NULL
            Reason   : Renew the free accounts that are close to their expiry time and also that have not been explicitly exited by the host.
                       The last check is important because when a host has explicitly ended the meeting we don't need to renew it.
        '''
        q = '''
            SELECT SLC.ID, SLC.zoom_account_id, SLC.zoom_meeting_id, SLC.zoom_meeting_host_email, SLC.lecture_name, SLC.meeting_scheduled_date, SLC.duration_minutes
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
            WHERE ZAP.is_account_paid IS NOT TRUE AND (SLC.host_join_time < $1 AND SLC.host_explicitly_ended_meeting IS NULL);
            '''
        db_result_active_meeting_schedules_to_update = await connection.fetch(q, datetime_minimum_allowed)

    for db_row_active_schedule in db_result_active_meeting_schedules_to_update:
        # Its better to retrieve account at runtime than obtaining all at ones so that our decisions are based only on the latest data
        # Also when picking up the new account from pool, pick only the free zoom account because paid accounts are reserved for clients those who have been allowed to use it.
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT ID, zoom_jwt_api_key, zoom_jwt_api_secret, account_email
                    FROM eg_zoom_accounts_pool
                    WHERE is_meeting_active IS NOT true AND is_account_paid IS NOT TRUE
                    LIMIT 1;
                    '''
                db_result_free_zoom_account = await connection.fetchrow(q)
                if db_result_free_zoom_account is None:
                    print('  @@ ERROR: No available zoom accounts in pool to renew')
                    continue

                # After retrieveing 1 account from pool, mark it as unavailable so that any concurrent process
                # doesn't take it up until we have allotted it into "eg_zoom_scheduled_live_classes"
                q = "UPDATE eg_zoom_accounts_pool SET is_meeting_active = true WHERE ID = $1;"
                await connection.execute(q, db_result_free_zoom_account['id'])

        print('  | Renewing existing meeting id %s with new account %s' % (db_row_active_schedule['zoom_meeting_id'], db_result_free_zoom_account['account_email']))

        jwt_token = getJWTToken(db_result_free_zoom_account['zoom_jwt_api_key'], db_result_free_zoom_account['zoom_jwt_api_secret'])
        meeting_details = await getNewMeetingDetails(jwt_token, db_row_active_schedule['lecture_name'], db_row_active_schedule['meeting_scheduled_date'], db_row_active_schedule['duration_minutes'])

        async with pool.acquire() as connection:
            async with connection.transaction():
                # Update the schedule in table "eg_zoom_scheduled_live_classes" with the new zoom meeting details.
                # Note: We should also reset the column "host_join_time" so that its aligned with the concept of "MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW"
                q = '''
                    UPDATE eg_zoom_scheduled_live_classes
                    SET host_join_time = NULL, zoom_account_id = $1, zoom_meeting_id = $2, zoom_meeting_password = $3, zoom_meeting_start_url = $4
                    WHERE ID = $5;
                    '''
                await connection.execute(q, db_result_free_zoom_account['id'], meeting_details['meeting_id'], meeting_details['password'], meeting_details['start_url'], db_row_active_schedule['id'])
                # Update the old meeting details asscocited with the zoom account in table "eg_zoom_accounts_pool" so that it can be later freed by script "autoFreeZoomAccountsPool.py"
                q = '''
                    UPDATE eg_zoom_accounts_pool
                    SET zoom_meeting_id_before_autorenew = $1, zoom_meeting_id_autorenewed_date = NOW() AT TIME ZONE 'UTC'
                    WHERE ID = $2;
                    '''
                await connection.execute(q, db_row_active_schedule['zoom_meeting_id'], db_row_active_schedule['zoom_account_id'])

    # Update the cron last run date
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())