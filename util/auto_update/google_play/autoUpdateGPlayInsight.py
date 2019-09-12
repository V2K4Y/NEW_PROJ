"""
Google Play Android APP Schema

'''
The record of this table is already known for sure as we know the account email for which the developer account is linked to.
Column definitions:
    • acc_email                     : google play developer accont email
'''
eg_googleplay_dev_accounts = '''
CREATE TABLE eg_googleplay_dev_accounts (
    ID SERIAL NOT NULL,
    acc_email VARCHAR(50) NOT NULL,
    PRIMARY KEY(ID)
);
'''

'''
This table is populated by either fetching data from google play console when eg_android_app_package_insights is populated
or when payment or signup is done on the new app and the record of that app is not present in this table.

Column definitions:
    • google_dev_account_id         : FOREIGN key, reference to eg_googleplay_dev_accounts. Null constraint allow it to update data from
                                      the request header where google play developer account email can not be known. Its value will be
                                      updated when the entry for the same package will be created in "eg_android_app_package_insights".
    • package_name                  : Name of android app package
    • pack_type                     : Type of the android app packages. This column will be updated manually and is needed by 
                                      android automation project to push updates to app, as the codes are different for each package type.
    • origin_wl_id                  : The whitelabel client id who owns android app packages.
Android package are of 3 types:
    • Whitelabel app    : code 0
‌    • L2 App            : code 1
‌    • L3 App            : code 2
'''
eg_android_app_packages = '''
CREATE TABLE eg_android_app_packages (
    ID SERIAL NOT NULL,
    google_dev_account_id INTEGER,
    package_name TEXT UNIQUE NOT NULL,
    origin_wl_id INTEGER,
    package_type NUMERIC(1),
    PRIMARY KEY(ID),
    FOREIGN KEY (origin_wl_id) REFERENCES eg_whitelabel_clients(ID),
    FOREIGN KEY (google_dev_account_id) REFERENCES eg_googleplay_dev_accounts(ID)
);
'''

'''
Column definitions:
    • daily_user_installs           : "Unique Users" who installed the app on one or more of their devices for the first time.
                                      We are targetting the metric for "Unique Users" as it will be directly compared against user signups.
    • active_device_installations   : Number of Android devices that have been online at least once in the past 30 days that have your app installed.
    • install_events                : How many times the app has been installed on a device, including devices that previously uninstalled your app and are installing it again.
    • update_events                 : How many times the app has been updated.
    • uninstall_events              : How many times the app has been uninstalled.
    • daily_crash_count             : Crash reports collected from Android devices whose users have opted in to automatically share usage and diagnostics data.
    • daily_anr_count               : Application not responding (ANR) reports collected from Android devices whose users have opted in to automatically share usage and diagnostics data.
    • daily_average_rating          : Average star rating this app received across all ratings submitted up to and including the past day. For each user submitting a rating,
                                      only their most recent rating of the app is counted.
    • total_average_rating          : Average star rating this app has received across all ratings submitted.
'''
eg_android_app_package_insights = '''
CREATE TABLE eg_android_app_package_insights (
    ID SERIAL NOT NULL,
    app_package_id INTEGER NOT NULL,
    date_created TIMESTAMP WITH TIME ZONE NOT NULL,
    daily_user_installs INTEGER,
    active_device_installations INTEGER,
    install_events INTEGER,
    update_events INTEGER,
    uninstall_events INTEGER,
    daily_crash_count INTEGER,
    daily_anr_count INTEGER,
    daily_average_rating NUMERIC(3, 2),
    total_average_rating NUMERIC(3, 2),
    PRIMARY KEY(ID),
    UNIQUE (app_package_id, date_created),
    FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
);
'''
"""

import os, re, glob, csv, json, pickle
from hashlib import md5
from datetime import datetime, timedelta, timezone
from collections import OrderedDict
import logging

from subprocess import Popen, PIPE
from dotenv import load_dotenv
import asyncpg, asyncio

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

BOTO_CONFIG_FOLDER = os.path.join(os.getcwd(), 'boto_config')
LOG_DUMP_FOLDER = 'log_dumps'
CACHE_DUMP_FOLDER = 'cache_dumps'
if not os.path.exists(LOG_DUMP_FOLDER):
    os.mkdir(LOG_DUMP_FOLDER)
if not os.path.exists(CACHE_DUMP_FOLDER):
    os.mkdir(CACHE_DUMP_FOLDER)

########################################################################################

# GCP timezone where log files are dumped. Currently its Pacific Time: UTC -7
# Check installation related metrics at URL: https://support.google.com/googleplay/android-developer/answer/139628?co=GENIE.Platform%3DDesktop&hl=en
GCP_BUCKET_TIMEZONE_OFFSET = timedelta(hours=-7, minutes=0)
# Android accounts and the bucket name
ANDROID_BUCKET_IDS = OrderedDict((
    ('android1@edugorilla.org',  'pubsite_prod_7369169300102473469'),
    ('android2@edugorilla.org',  'pubsite_prod_7928923945749966383'),
    ('android3@edugorilla.org',  'pubsite_prod_8933876543153055702'),
    ('android4@edugorilla.org',  'pubsite_prod_8289385629146726672'),
    ('android5@edugorilla.org',  'pubsite_prod_7927921140104315807'),
    ('developer@edugorilla.com', 'pubsite_prod_rev_04030663689129646551')
))

########################################################################################

ANDROID_SPECS = {
    'installs': [('Daily User Installs', 'daily_user_installs'), ('Active Device Installs', 'active_device_installations'), ('Install events', 'install_events'), ('Update events', 'update_events'), ('Uninstall events', 'uninstall_events')],
    'ratings': [('Daily Average Rating', 'daily_average_rating'), ('Total Average Rating', 'total_average_rating')],
    'crashes': [('Daily Crashes', 'daily_crash_count'), ('Daily ANRs', 'daily_anr_count')]
}

def getCurrentUTCTime():
    return datetime.utcnow().replace(tzinfo=timezone.utc)


def getFileLastModifiedDelayInHours(fpath):
    from datetime import datetime
    curr_time = datetime.utcnow()
    file_modified_time = datetime.utcfromtimestamp(os.path.getmtime(fpath))
    time_delta = curr_time - file_modified_time
    hours = round(time_delta.days*24 + time_delta.seconds/3600)
    return hours


def runComd(cmd):
    ###############################################################
    # Cache file will only be used if the gap from last modified date is less than "MAX_CACHE_AGE_IN_HOURS"
    # This acts as a preventive measure for repetitive downloading same files. Hence old cache files will get invalidated.
    MAX_CACHE_AGE_IN_HOURS = 2
    ###############################################################

    cache_file = "%s/%s.cache" % (CACHE_DUMP_FOLDER, md5(cmd.encode()).hexdigest()[:10])
    cache_file = cache_file.replace('\\', '/')      # This just helps to use the cache between: Unix & Windows
    if os.path.exists(cache_file):
        # Check if cache is old enough to be avoided
        if getFileLastModifiedDelayInHours(cache_file) < MAX_CACHE_AGE_IN_HOURS:
            with open(cache_file, 'rb') as f:
                return f.read()

    # Wait for process termination
    proc = Popen(cmd, shell=True, stdout=PIPE)
    out, err = proc.communicate()
    with open(cache_file, 'wb') as f:
        f.write(out)
    return out

def readGCPInstallFileData(file_path):
    """ Read the GCP dumped files and converts the string date into a python timezone aware datetime object """
    file_data_rows = []
    with open(file_path, 'r', encoding='utf-16') as f:      # GCP bucket files are 'utf-16'
        reader = csv.DictReader(f)
        for row in reader:
            # As the dump is generated at the end of day make sure to append that in the timestamp as it won't be present by default,
            # and make the timestamp timezone aware
            row['Date'] += " 23:59:59"
            captured_date = datetime.strptime(row['Date'], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
            row['Date'] = captured_date
            file_data_rows.append(row)
    return file_data_rows


def getCurrentlyGeneratedFileInsight(acc_email, bucket_id):
    # Update access key location for google storage bucket access
    boto_config_file = '%s/%s.boto' % (BOTO_CONFIG_FOLDER, acc_email)
    if not os.path.exists(boto_config_file):
        raise Exception("Config file not present at mentioned location")
    os.environ['BOTO_CONFIG'] = boto_config_file

    # Aggregate apps and report generation dates
    apps_gbucked_file_data = OrderedDict()
    def getFile(cmd, pattern):
        # Update access key location for google storage bucket access
        response = runComd(cmd).decode().split()
        # Aggregate apps and report generation dates
        for abs_path in response:
            basename = os.path.basename(abs_path)
            match = re.search(pattern, basename)
            if match:
                package_name = match.group(1)
                raw_date = match.group(2)
                # As the file is generated at the start of month, its time part of timestamp would be in sync by being at default value of 00:00:00
                date_time = datetime.strptime(raw_date, "%Y%m").replace(tzinfo=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
                if package_name not in apps_gbucked_file_data:
                    apps_gbucked_file_data[package_name] = [(date_time, abs_path)]
                else:
                    apps_gbucked_file_data[package_name].append((date_time, abs_path))

    # Install Data
    cmd = "gsutil ls gs://%s/stats/installs/*.csv" % bucket_id
    pattern = r'installs_(\S+)_(\d{6,6})_overview\.csv'
    getFile(cmd, pattern)

    # Rating Data
    cmd = "gsutil ls gs://%s/stats/ratings/*.csv" % bucket_id
    pattern = r'ratings_(\S+)_(\d{6,6})_overview\.csv'
    getFile(cmd, pattern)

    # Crash Data
    cmd = "gsutil ls gs://%s/stats/crashes/*.csv" % bucket_id
    pattern = r'crashes_(\S+)_(\d{6,6})_overview\.csv'
    getFile(cmd, pattern)
    return apps_gbucked_file_data


async def getPackageDBLastUpdateDates(pool):
    """ Get dates from database for the various Android apps, when their usage data was updated """
    # Notice that we have used LEFT JOIN. The idea of the data in "db_packages_last_update" is not only to capture
    # the last update date, but also to know whether an app already exists in table "eg_googleplay_android_apps".
    # We have also used the condition `daily_user_installs IS NOT NULL` as we are updating three files
    # (installs, crashes, ratings) data in a single table `eg_google_play_android_apps_insight`. It may possible
    # that we don't have `installs` file for an app but the files for `ratings` and `crashes` is present. This 
    # happens becuase of the way google updates bulk reports for `installs` files.
    async with pool.acquire() as connection:
        q = '''
            SELECT AA.android_package_name, AAI.date_created AS last_update_date
            FROM eg_googleplay_android_apps AS AA
            LEFT JOIN (
                SELECT DISTINCT ON (android_app_id) android_app_id, date_created
                FROM eg_googleplay_android_apps_insight
                WHERE daily_user_installs IS NOT NULL
                ORDER BY android_app_id, date_created DESC
            ) AS AAI ON AAI.android_app_id = AA.ID
            ORDER BY AA.ID;
            '''
        db_packages_last_update = await connection.fetch(q)
    db_packages_last_update = {_['android_package_name']: _['last_update_date'] for _ in db_packages_last_update}
    return db_packages_last_update


async def updateLatestAppVersionData(pool, acc_email, bucket_id, db_packages_last_update):
    """
    Download Google Play Console app version log files based on the database last update
        STEP 1: Aggregate the filenames that need to be downloaded based on last update data
        STEP 2: Download the files and save locally
        STEP 3: Upadate database based on the data in these files
    """

    #####################################################################################
    # STEP 1: Aggregate the filenames that need to be downloaded based on last update data
    download_files_ordered = OrderedDict()

    # Get the packages published by the current email
    async with pool.acquire() as connection:
        q = '''
            SELECT APPS.android_package_name
            FROM eg_googleplay_dev_accounts AS GDA
            INNER JOIN eg_googleplay_android_apps AS APPS ON APPS.acccount_id = GDA.ID
            WHERE GDA.acc_email=$1;
            '''
        owned_packages = [_['android_package_name'] for _ in await connection.fetch(q, acc_email)]

    for package_name in owned_packages:
        db_last_update = db_packages_last_update[package_name]
        """
        If db_last_update for a package is None, it means there is no install file for this package till this time.
        That's why we are not updating the app version data of this package until the file is not dumped by google.
        """
        if db_last_update:
            dblast_update_local_time = db_last_update.astimezone(tz=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
            app_version_fname = "gs://{0}/stats/installs/installs_{1}_{2}{3:0>2}_app_version.csv".format(bucket_id, package_name, dblast_update_local_time.year, dblast_update_local_time.month)
            download_files_ordered[package_name] = app_version_fname

    logger.info('Total files download: %s' % len(download_files_ordered))
    #####################################################################################

    #####################################################################################
    # STEP 2: Download the files and save locally
    # Set environment variable
    max_file_per_batch = 25
    boto_config_file = '%s/%s.boto' % (BOTO_CONFIG_FOLDER, acc_email)
    if not os.path.exists(boto_config_file):
        raise Exception("Config file not present at mentioned location")
    os.environ['BOTO_CONFIG'] = boto_config_file
    download_files_array = list(download_files_ordered.values())
    # Check folder existence
    log_dump_location = "%s/%s" % (LOG_DUMP_FOLDER, acc_email)
    if not os.path.exists(log_dump_location):
        os.makedirs(log_dump_location)
    # Start download
    for start_idx in range(0, len(download_files_array), max_file_per_batch):
        cmd = "gsutil -m cp %s %s" % (' '.join(download_files_array[start_idx:start_idx+max_file_per_batch]), log_dump_location)
        runComd(cmd)
    #####################################################################################

    #####################################################################################
    # STEP 3: Upadate database based on the data in these files
    new_rows_to_insert_in_db = []
    for package_name, file_name in download_files_ordered.items():
        file_path = "%s/%s" % (log_dump_location, os.path.basename(file_name))
        file_data_rows = readGCPInstallFileData(file_path)

        db_last_update = db_packages_last_update[package_name]
        curr_app_max_version = -1
        for row in file_data_rows:
            # Because we have the month file, we need to skip data rows until we get to the current date
            if db_last_update and db_last_update > row['Date']:
                logger.info('Skipping row data for app "%s" for date %s (Last Update: %s)' % (package_name, row['Date'], db_last_update))
                continue
            # Append the recent entries
            curr_app_version = int(row['App Version Code'])
            if curr_app_version > curr_app_max_version:
                curr_app_max_version = curr_app_version
        new_rows_to_insert_in_db.append([curr_app_max_version, package_name])

    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "UPDATE eg_googleplay_android_apps SET curr_app_version=$1 WHERE android_package_name=$2;"
            await connection.executemany(q, new_rows_to_insert_in_db)
    #####################################################################################


def downloadOverviewLogFilesBasedOnLastDBUpdate(acc_email, db_packages_last_update, apps_gbucked_file_data):
    """ Download Google Play Console log files based on the database last update """

    download_files_array = []                     # Actual array used to download files
    download_files_ordered = OrderedDict()        # This is just for debugging purpose

    for package_name, report_file_dates in apps_gbucked_file_data.items():
        # Sort the file list
        report_file_dates = sorted(report_file_dates, key=lambda x: x[0])
        db_last_update = db_packages_last_update.get(package_name)
        if db_last_update:
            """
            Download files only if last update date is more than 3 days behind the current date.
            Eg. if today is 27 July, download report file if last update happend before 24 July
            This is done because even if we download the report file of "July 2019", then the most recent entry will be of 24 July only.
            This happens becuase of the way google updates bulk reports on bucket storage
            """

            if (getCurrentUTCTime()-db_last_update).days > 3:
                # We are approximating "db_last_update" to 1st day of the month to decide which GCP files are needed.
                # Becuse GCP bulk report files are approximated to 1st day of month of local timezone, we need to do the same with timings of "db_last_update"
                # For this we need to first convert "db_last_update" to local timezone before approximation, and not the other way round.
                dblast_update_local_time = db_last_update.astimezone(tz=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
                approximated_dblast_update_local_time = dblast_update_local_time.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
                # Check how many files are needed to be downloaded. We may end up in downloading multiple files, if our DB was not updated for more than a month.
                for idx, report_date in enumerate(report_file_dates):
                    if report_date[0] >= approximated_dblast_update_local_time:
                        download_files_ordered[package_name] = report_file_dates[idx:]
                        download_files_array.extend(map(lambda x: x[1], report_file_dates[idx:]))
                        break
                    else:
                        logger.info(' # Skipping the month file "%s" for app: %s (Last update on: %s)' % (report_date[0], package_name, dblast_update_local_time))
            else:
                logger.info(' # Skipping all files for app "%s" as last update happened within 3 days' % package_name)
        else:
            # All files need to be downloaded. And control can come here either in 2 cases:
            # 1. App doesn't exists in table "eg_googleplay_android_apps"
            # 2. App exists in table "eg_googleplay_android_apps" but no insight exists in "eg_googleplay_android_apps_insight"
            download_files_ordered[package_name] = report_file_dates
            download_files_array.extend(map(lambda x: x[1], report_file_dates))

    logger.info('Total apps: %s' % len(apps_gbucked_file_data.keys()))
    logger.info('Apps for which file are needed: %s' % len(download_files_ordered.keys()))
    logger.info('Total files download: %s' % len(download_files_array))

    # Download respective log files in batches of 25 otherwise cmd string will become too long.
    log_dump_location = "%s/%s" % (LOG_DUMP_FOLDER, acc_email)
    if not os.path.exists(log_dump_location):
        os.makedirs(log_dump_location)
    max_file_per_batch = 25
    for start_idx in range(0, len(download_files_array), max_file_per_batch):
        cmd = "gsutil -m cp %s %s" % (' '.join(download_files_array[start_idx:start_idx+max_file_per_batch]), log_dump_location)
        runComd(cmd)

    # Save a copy on disk locally, so that repeated runs of "updateOverviewDataFromLogFiles()" don't need to run "downloadOverviewLogFilesBasedOnLastDBUpdate()" again
    with open(log_dump_location+'/download_files_ordered.dat', 'wb') as f:
        pickle.dump(download_files_ordered, f)

    return download_files_ordered


async def updateOverviewDataFromLogFiles(pool, acc_email, db_packages_last_update, download_files_ordered):
    log_dump_location = "%s/%s" % (LOG_DUMP_FOLDER, acc_email)
    if db_packages_last_update is None:
        logger.info('No data passed for "db_packages_last_update". Reading from database')
        db_packages_last_update = await getPackageDBLastUpdateDates(pool)
    if download_files_ordered is None:
        logger.info('No data passed for "download_files_ordered". Reading from local cached file')
        with open('%s/download_files_ordered.dat' % log_dump_location, 'rb') as f:
            download_files_ordered = pickle.load(f)

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_googleplay_dev_accounts WHERE acc_email=$1;"
        acc_email_id = await connection.fetchval(q, acc_email)
        if not acc_email_id:
            async with connection.transaction():
                q = "INSERT INTO eg_googleplay_dev_accounts(acc_email) VALUES($1) RETURNING ID;"
                acc_email_id = await connection.fetchval(q, acc_email)

        for package_name, report_files_ds in download_files_ordered.items():
            if package_name not in db_packages_last_update:
                # Insert device in table "eg_googleplay_android_apps" and retrieve ID
                logger.info('"%s" app non-exitent in database. Inserted new' % package_name)
                async with connection.transaction():
                    q = "INSERT INTO eg_googleplay_android_apps(acccount_id, android_package_name) VALUES($1, $2) RETURNING ID;"
                    android_app_id = await connection.fetchval(q, acc_email_id, package_name)
            else:
                # Retrieve id of the app
                q = "SELECT ID FROM eg_googleplay_android_apps WHERE android_package_name=$1;"
                android_app_id = await connection.fetchval(q, package_name)

            # Update insight from files into table
            db_last_update = db_packages_last_update.get(package_name)
            new_rows_to_insert_in_db = []

            # Get all attributes of table "eg_googleplay_android_apps_insight"
            # Extra columns in "eg_googleplay_android_apps_insight"
            extra_attributes = ['android_app_id', 'date_created']
            android_specs_attributes = [y[1] for x in ANDROID_SPECS.values() for y in x]
            table_attribute_list = extra_attributes + android_specs_attributes

            init_dict_ds = dict(map(lambda x: (x[1], None), [y for x in ANDROID_SPECS.values() for y in x]))
            # data structure to store package data index by date
            app_data_structure = OrderedDict()
            def readGCPFileData(file_path, spec):
                """
                Read the GCP dumped files and converts the string date into a python timezone aware datetime object.
                This function is used to read three types of files `[install, ratings, crashes]` and based on these files it will update
                app_data_structure by getting `keys_of_interest` from `spec` and checking whether `row[key]` belongs to the same `key_of_interest` or not.
                """
                def getDataFromFile(file_path, keys_of_interest):
                    with open(file_path, 'r', encoding='utf-16') as f:      # GCP bucket files are 'utf-16'
                        reader = csv.DictReader(f)
                        for row in reader:
                            # As the dump is generated at the end of day make sure to append that in the timestamp as it won't be present by default,
                            # and make the timestamp timezone aware
                            row['Date'] += " 23:59:59"
                            captured_date = datetime.strptime(row['Date'], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
                            row['Date'] = captured_date
                            if row['Package Name'] not in app_data_structure:
                                app_data_structure[row['Package Name']] = OrderedDict()

                            if row['Date'] not in app_data_structure[row['Package Name']]:
                                app_data_structure[row['Package Name']][row['Date']] = init_dict_ds.copy()

                            for key in keys_of_interest:
                                if row[key[0]].isdigit():
                                    row[key[0]] = int(row[key[0]])
                                elif row[key[0]] == "NA":
                                    row[key[0]] = None
                                else:
                                    row[key[0]] = float(row[key[0]])
                                app_data_structure[row['Package Name']][row['Date']][key[1]] = row[key[0]]

                            app_data_structure[row['Package Name']][row['Date']]['date_created'] = row['Date']

                keys_of_interest = ANDROID_SPECS[spec]
                # get data from file and update app_data_structure by this file data.
                getDataFromFile(file_path, keys_of_interest)

            for report in report_files_ds:
                file_name = os.path.basename(report[1])
                file_path = "%s/%s" % (log_dump_location, file_name)
                readGCPFileData(file_path, file_name.split('_')[0])

            for package_name, date_record in app_data_structure.items():
                for date, row in date_record.items():
                    # Because we have the month file, we need to skip data rows until we get to the current date
                    if db_last_update and db_last_update >= row['date_created']:
                        logger.info('Skipping row data for app "%s" for date %s (Last Update: %s)' % (package_name, row['date_created'], db_last_update))
                        continue
                    # Append the recent entries
                    logger.info('New row data for app "%s" for date: %s' % (package_name, row['date_created']))
                    # Update android_app_id 
                    row['android_app_id'] = android_app_id
                    new_rows_to_insert_in_db.append([row[attribute] for attribute in table_attribute_list])

            """
            Google play statistics data is not in accordance with one another, i.e., it is possible that for any date we have data for app's rating but no data for
            app install for any app. In this case data will be inserted in database by keeping install attributes NULL and values for rating's attributes. 
            After Some time when google dumps data for app's installs for the same date. Here instead of inserting new row, update on existing record should be done. 
            Docs about CONFLICT: https://www.postgresql.org/docs/10/sql-insert.html#SQL-ON-CONFLICT
            """
            # update query arguments
            update_q = ["%s=$%s" % (attr, idx + len(extra_attributes) + 1) for idx, attr in enumerate(android_specs_attributes)]
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_googleplay_android_apps_insight
                        (%s)
                    VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                    ON CONFLICT (android_app_id, date_created)
                    DO UPDATE SET %s;
                    ''' % (", ".join(table_attribute_list), ", ".join(update_q))
                await connection.executemany(q, new_rows_to_insert_in_db)


async def main():
    """
    STEP 1: Update the app install, uninstall, .... data
    STEP 2: Update the app's latest play-store version data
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
            download_files_ordered = downloadOverviewLogFilesBasedOnLastDBUpdate(email, db_packages_last_update, apps_gbucked_file_data)
            # Update database based on selecteviely downloaded GCP log files
            await updateOverviewDataFromLogFiles(pool, email, db_packages_last_update, download_files_ordered)
        else:
            logger.info('GCP Bucket ID non-existent for email: %s' % email)

    # Update the data for package latest versions. for this we need to re-generate "db_packages_last_update" as it would have become out-dated by now
    db_packages_last_update = await getPackageDBLastUpdateDates(pool)
    for email, bucket_id in ANDROID_BUCKET_IDS.items():
        if bucket_id:
            await updateLatestAppVersionData(pool, email, bucket_id, db_packages_last_update)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())