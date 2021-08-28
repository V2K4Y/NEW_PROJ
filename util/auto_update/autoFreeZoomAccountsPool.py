import os
from dotenv import load_dotenv
import asyncpg, asyncio
from tornado.web import escape
from datetime import datetime, timedelta
from dateutil import tz
from bs4 import BeautifulSoup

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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'], min_size=1, max_size=1)

    CRON_ID = None
    cron_start_date = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))

    MAX_IDLE_SECONDS_FOR_ZOOM_ACCOUNT_WITHOUT_HOST = int(os.getenv('MAX_IDLE_SECONDS_FOR_ZOOM_ACCOUNT_WITHOUT_HOST'))
    datetime_maximum_allowed = cron_start_date - timedelta(seconds=MAX_IDLE_SECONDS_FOR_ZOOM_ACCOUNT_WITHOUT_HOST)

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_cron_services WHERE script_name = 'autoFreeZoomAccountsPool.py'"
        CRON_ID = await connection.fetchval(q)
        if CRON_ID is None:
            print(">> Script not registered in eg_cron_services")
            # Return if the cron id is not valid
            return

        '''
        Below query considers a reserverd "zoom_account_id" eligible to be freed for below cases:
            CASE 1: When the meeting has been scheduled but the host hasn't started, and "meeting_scheduled_date" became more than the threshold time "datetime_maximum_allowed"
                    In this case "last_ping_from_host" will be NULL, and we instead refer to "meeting_scheduled_date" to make decision.
        
            CASE 2: When the meetting was started properly and the host exited or the meeting was completed and the exit duration became more than "datetime_maximum_allowed"
                    In this case "last_ping_from_host" will not be NULL, and we refer to its value to make decision.
        '''
        q = '''
            SELECT ID, zoom_account_id, last_ping_from_host
            FROM eg_zoom_scheduled_live_classes
            WHERE zoom_account_id IS NOT NULL AND (
                (last_ping_from_host IS NOT NULL AND last_ping_from_host < $1) OR
                (last_ping_from_host IS NULL AND meeting_scheduled_date < $1)
            );
            '''
        db_result_inactive_accounts = await connection.fetch(q, datetime_maximum_allowed)
        async with connection.transaction():
            # Free the reserved zoom account, if required
            if db_result_inactive_accounts:
                q = "UPDATE eg_zoom_scheduled_live_classes SET zoom_account_id = NULL WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, (*map(lambda x: x['id'], db_result_inactive_accounts),))
                q = "UPDATE eg_zoom_accounts_pool SET is_meeting_active = NULL WHERE ID = ANY($1::INT[]);"
                await connection.execute(q, (*map(lambda x: x['zoom_account_id'], db_result_inactive_accounts),))
            # Update the cron last run date
            q = "INSERT INTO eg_cron_services_log (cron_id, date_created) VALUES ($1, $2);"
            await connection.execute(q, CRON_ID, cron_start_date)
            print(">> Updated eg_cron_services_log.")


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())