import os, logging
from collections import OrderedDict
from dotenv import load_dotenv
from subprocess import Popen, PIPE
from datetime import datetime, timedelta, timezone

import asyncpg, asyncio

from googlePlayUtil import getAppInsightFile, prepareDBRowsFromLogFiles, downloadOverviewLogFilesBasedOnLastDBUpdate, ANDROID_BUCKET_IDS

dotenv_path = os.path.join(os.path.dirname(__file__), '../../../.env')
load_dotenv(dotenv_path)

def getLogger():
    logger = logging.getLogger(__name__)
    logger.setLevel(logging.INFO)

    s_handler = logging.StreamHandler()
    s_handler.setLevel(logging.INFO)
    s_format = logging.Formatter('%(name)s - %(levelname)s - %(message)s')
    s_handler.setFormatter(s_format)
    logger.addHandler(s_handler)

    return logger

logger = getLogger()

PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])

######################################################################

# App Installs attributes for which the data is needed
INSTALL_SPECS = [('Daily User Installs', 'daily_user_installs'), ('Active Device Installs', 'active_device_installations'), ('Install events', 'install_events'), ('Update events', 'update_events'), ('Uninstall events', 'uninstall_events')]


def getCurrentlyGeneratedFileInsight(acc_email, bucket_id):
    # Get All App Installs Files
    cmd = "gsutil ls gs://%s/stats/installs/*.csv" % bucket_id
    pattern = r'installs_(\S+)_(\d{6,6})_overview\.csv'

    # Store crash_files with correspoding dates for each package
    apps_gbucked_file_data = getAppInsightFile(cmd, pattern, acc_email)
    return apps_gbucked_file_data


async def getPackageDBLastUpdateDates(pool):
    """ Get dates from database for the various Android apps, when their usage data was updated """
    # Notice that we have used LEFT JOIN. The idea of the data in "db_packages_last_update" is not only to capture
    # the last update date, but also to know whether an app already exists in table "eg_android_app_packages".
    async with pool.acquire() as connection:
        q = '''
            SELECT AA.package_name, AAI.last_update_date
            FROM eg_android_app_packages AS AA
            LEFT JOIN (
                SELECT app_package_id, MAX(date_created) AS last_update_date
                FROM eg_analytics_android_app_installs
                GROUP BY app_package_id
            ) AS AAI ON AAI.app_package_id = AA.ID
            ORDER BY AA.ID;
            '''
        db_packages_last_update = await connection.fetch(q)
    db_packages_last_update = {_['package_name']: _['last_update_date'] for _ in db_packages_last_update}
    return db_packages_last_update


async def updateOverviewDataFromLogFiles(pool, acc_email, db_packages_last_update, download_files_ordered):
    insert_db_rows = await prepareDBRowsFromLogFiles(pool, acc_email, db_packages_last_update, download_files_ordered, INSTALL_SPECS, logger)
    batch_size = 500

    for st_idx in range(0, len(insert_db_rows), batch_size):
        insert_rows_batch = insert_db_rows[st_idx : st_idx + batch_size]
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_analytics_android_app_installs (app_package_id, date_created, last_update_date, daily_user_installs, active_device_installations, install_events, update_events, uninstall_events)
                    VALUES($1, $2, $3, $4, $5, $6, $7, $8);
                    '''
                await connection.executemany(q, insert_rows_batch)


async def main():
    """
    STEP 1: Update the app installs data
    """
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Get last update day of packages from database
    db_packages_last_update = await getPackageDBLastUpdateDates(pool)

    for email, bucket_id in ANDROID_BUCKET_IDS.items():
        if bucket_id:
            logger.info('Checking GCP bucket linked with email: %s' % email)
            # Get the logs of file currently residing in GCP bucket for this email
            apps_gbucked_file_data = getCurrentlyGeneratedFileInsight(email, bucket_id)
            # Download Google Play Console log files based on the database last update
            download_files_ordered = downloadOverviewLogFilesBasedOnLastDBUpdate(email, db_packages_last_update, apps_gbucked_file_data, logger)
            # Update database based on selecteviely downloaded GCP log files
            await updateOverviewDataFromLogFiles(pool, email, db_packages_last_update, download_files_ordered)
        else:
            logger.info('GCP Bucket ID non-existent for email: %s' % email)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())