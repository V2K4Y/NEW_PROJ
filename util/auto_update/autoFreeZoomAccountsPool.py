# Internal libraries
import os
import asyncio
from datetime import datetime, timedelta

# External libraries
from dotenv import load_dotenv
import asyncpg, aiohttp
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
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def endExistingMeeting(oauth_access_token, meeting_id):
    meeting_ended, meeting_deleted = False, False
    # End the live session of meeting
    req_headers = {
        'Authorization': 'Bearer %s' % oauth_access_token,
        'Content-Type': 'application/json',
    }
    req_body = {
        "action": "end"
    }
    url = "https://api.zoom.us/v2/meetings/%s/status" % meeting_id
    async with aiohttp.ClientSession() as session:
        resp = await session.put(url, headers=req_headers, json=req_body)
        if resp.status == 204:
            meeting_ended = True 

    # Delete the meeting (this is important because someone can start an ended meeting as well, if not deleted)
    req_headers = {
        'Authorization': 'Bearer %s' % oauth_access_token,
    }
    url = "https://api.zoom.us/v2/meetings/%s" % meeting_id
    async with aiohttp.ClientSession() as session:
        resp = await session.delete(url, headers=req_headers)
        if resp.status == 204:
            meeting_deleted = True
    if meeting_ended and meeting_deleted:
        return True
    else:
        return False


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST = 900
    datetime_minimum_without_host = cron_start_date - timedelta(seconds=MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST)

    MAX_IDLE_SECONDS_FOR_ZOOM_ACC_AFTER_MEETING_AUTORENEW = int(os.getenv('MAX_IDLE_SECONDS_FOR_ZOOM_ACC_AFTER_MEETING_AUTORENEW'))
    datetime_minimum_after_autorenew = cron_start_date - timedelta(seconds=MAX_IDLE_SECONDS_FOR_ZOOM_ACC_AFTER_MEETING_AUTORENEW)

    db_result_scheduled_meeting_inactive_accounts, db_result_auto_renewed_meeting_inactive_accounts, db_result_errored_inactive_accounts = [], [], []

    print("\n>> Cron started")
    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoFreeZoomAccountsPool.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        '''
        Accumulate the reserved inactive zoom accounts for which scheduling had happened but the meeting is not going on.
        Below query considers a reserverd inactive "zoom_account_id" eligible to be freed for below cases:
            CASE 1: When the meeting has been scheduled but the host hasn't joined, and "meeting_scheduled_date" became more than the threshold "datetime_minimum_without_host"
                    In this case "last_ping_from_host" will be NULL, and we instead refer to "meeting_scheduled_date" to make decision.

            CASE 2: When the meeting was started properly and the host exited or the meeting was completed but host doesn't ended the meeting explicitly and the exit duration became more than "datetime_minimum_without_host"

            CASE 3: When the meeting was started properly and after completing the meeting host explicitly ended the meeting.
        '''
        q = '''
            SELECT ZAP.ID AS zoom_account_id, ZAP.zoom_s2s_oauth_access_token, SLC.ID AS scheduled_id, SLC.zoom_meeting_id, LCC.origin_wl_id
            FROM eg_zoom_scheduled_live_classes AS SLC
            INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
            WHERE (last_ping_from_host IS NOT NULL AND (last_ping_from_host < $1 OR host_explicitly_ended_meeting))
                OR (last_ping_from_host IS NULL AND meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL < NOW());
            '''
        db_result_scheduled_meeting_inactive_accounts = await connection.fetch(q, datetime_minimum_without_host)

        # Accumulate the reserved inactive zoom accounts which got renewed, and are now lying idle
        q = '''
            SELECT ID, zoom_s2s_oauth_access_token, zoom_meeting_id_before_autorenew, zoom_meeting_id_autorenewed_date
            FROM eg_zoom_accounts_pool
            WHERE zoom_meeting_id_before_autorenew IS NOT NULL AND zoom_meeting_id_autorenewed_date < $1;
            '''
        db_result_auto_renewed_meeting_inactive_accounts = await connection.fetch(q, datetime_minimum_after_autorenew)

        # Sometimes due to API call error an account can get marked as "is_meeting_active" but it wasn't alloted to any schedule in "eg_zoom_scheduled_live_classes"
        # We accumulate such IDs below and delete them
        q = '''
            SELECT ZAP.ID
            FROM eg_zoom_accounts_pool AS ZAP
            LEFT JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.zoom_account_id = ZAP.ID
            WHERE SLC.zoom_account_id IS NULL AND is_meeting_active AND zoom_meeting_id_before_autorenew IS NULL;
            '''
        db_result_errored_inactive_accounts = await connection.fetch(q)

    # End any idle meeting refernce on cloud for the zoom account retrieved in "db_result_scheduled_meeting_inactive_accounts" and "db_result_auto_renewed_meeting_inactive_accounts"
    for db_row_inactive_account in db_result_scheduled_meeting_inactive_accounts:
        print('>> Deleteing inactive meeting_id %s of account id: %s' % (db_row_inactive_account['zoom_meeting_id'], db_row_inactive_account['zoom_account_id']))
        await endExistingMeeting(db_row_inactive_account['zoom_s2s_oauth_access_token'], db_row_inactive_account['zoom_meeting_id'])
    for db_row_inactive_account in db_result_auto_renewed_meeting_inactive_accounts:
        print('>> Deleteing auto-renewed meeting_id %s of account id: %s' % (db_row_inactive_account['zoom_meeting_id_before_autorenew'], db_row_inactive_account['id']))
        await endExistingMeeting(db_row_inactive_account['zoom_s2s_oauth_access_token'], db_row_inactive_account['zoom_meeting_id_before_autorenew'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Update DB to free the inactive zoom accounts for which scheduling had happened but the meeting is not going on.
            if db_result_scheduled_meeting_inactive_accounts:
                q = "UPDATE eg_zoom_scheduled_live_classes SET zoom_account_id = NULL WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, (*map(lambda x: x['scheduled_id'], db_result_scheduled_meeting_inactive_accounts),))
                q = "UPDATE eg_zoom_accounts_pool SET is_meeting_active = NULL WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, (*map(lambda x: x['zoom_account_id'], db_result_scheduled_meeting_inactive_accounts),))
            # Update DB to free the reserved inactive zoom accounts which got renewed, and are now lying idle
            if db_result_auto_renewed_meeting_inactive_accounts:
                q = '''
                    UPDATE eg_zoom_accounts_pool
                    SET is_meeting_active = NULL, zoom_meeting_id_before_autorenew = NULL, zoom_meeting_id_autorenewed_date = NULL
                    WHERE ID = ANY($1::INT[]);
                    '''
                await connection.execute(q, (*map(lambda x: x['id'], db_result_auto_renewed_meeting_inactive_accounts),))
            if db_result_errored_inactive_accounts:
                q = '''
                    UPDATE eg_zoom_accounts_pool
                    SET is_meeting_active = NULL, zoom_meeting_id_before_autorenew = NULL, zoom_meeting_id_autorenewed_date = NULL
                    WHERE ID = ANY($1::INT[]);
                    '''
                await connection.execute(q, [_['id'] for _ in db_result_errored_inactive_accounts])
                print('>> Freed errored account id:', len(db_result_errored_inactive_accounts))
            # Deleting meta key and meta value after end of the meeting for live class
            for meeting_inactive_account in db_result_scheduled_meeting_inactive_accounts:
                q = '''
                    DELETE FROM eg_%s_usermeta 
                    WHERE meta_key = 'hosting_live_class' AND meta_value = $1;
                    ''' % meeting_inactive_account['origin_wl_id']
                await connection.execute(q, str(meeting_inactive_account['scheduled_id']))
            # Update the cron last run date
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())