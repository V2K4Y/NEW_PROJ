import asyncio, os, asyncpg
from dotenv import load_dotenv
from datetime import datetime
from dateutil import tz
from common_required_function import sendGenericMailNotification

dotenv_path = os.path.join(os.path.dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PRIVILEDGE_CLIENT_ID = int(os.getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))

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

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    # The cutoff date signifies the last date starting from which, all the tasks for multi quality server get started.
    cutoff_date = datetime.strptime("11-03-2024 +0530", "%d-%m-%Y %z")

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoAlertMailOnDelayAutoPullZoomRecording.py';"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        # Get list of Live classes whose auto-pull recording delayed by 12 Hours.
        q = '''
            SELECT ARRAY_AGG(SLC.ID::TEXT)
            FROM eg_zoom_scheduled_live_classes AS SLC 
            INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.account_email = SLC.zoom_meeting_host_email
            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.Course_id
            WHERE SLC.dropbox_recorded_video_path IS NULL AND SLC.recording_enabled IS TRUE AND SLC.zoom_account_id IS NULL AND SLC.last_ping_from_host IS NOT NULL 
            AND SLC.date_created > $1 AND SLC.last_ping_from_host < NOW() - INTERVAL '12 HOURS' AND ZAP.is_account_paid;
            '''
        missed_live_class_recordings_list = await connection.fetchval(q, cutoff_date)

        if missed_live_class_recordings_list:
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'generic_mail_access_key';"
            generic_mail_access_key = await connection.fetchval(q)

            '''
            Send a mail notification to below mentioned team members when delay in auto pull live class recording.
            1           - Shashwat Vikram
            901         - Kshitij Srivastava
            4370791     - Shivam Singh
            5205768     - Shah Fahad
            '''
            to_user_ids = [4370791]
            cc_user_ids = [1, 901, 5205768]

            generic_mail_subject = "Alert: Delayed Live Class Auto-Pulled Recording"
            generic_mail_body = "The auto-pulling of live class recordings from the cloud has been delayed.<br>Please look into it.<br><br>The Live class IDs &#45; <b>%s</b>." % ((", ".join(missed_live_class_recordings_list)))
            await sendGenericMailNotification(generic_mail_subject, generic_mail_body, to_user_ids, PRIVILEDGE_CLIENT_ID, generic_mail_access_key, cc_user_ids)
            print("Mail sent for delay in auto pull live class recording.")
        
        async with connection.transaction():
            # Update the cron last run date
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())