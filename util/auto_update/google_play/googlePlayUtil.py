import os, re, csv, pickle
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from subprocess import Popen, PIPE

import asyncpg, asyncio

BOTO_CONFIG_FOLDER = os.path.join(os.getcwd(), 'boto_config')
LOG_DUMP_FOLDER = 'log_dumps'

if not os.path.exists(LOG_DUMP_FOLDER):
    os.mkdir(LOG_DUMP_FOLDER)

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
    ('android6@edugorilla.org',  'pubsite_prod_8739965022471755293'),
    ('android8@edugorilla.org',  'pubsite_prod_5183732136118116267'),
    ('android9@edugorilla.org',  'pubsite_prod_8661091951205481997'),
    ('developer@edugorilla.com', 'pubsite_prod_rev_04030663689129646551')
))

########################################################################################

def getCurrentUTCTime():
    return datetime.utcnow().replace(tzinfo=timezone.utc)


def runComd(cmd):
    # Wait for process termination
    proc = Popen(cmd, shell=True, stdout=PIPE)
    out, err = proc.communicate()
    return out


def getAppInsightFile(cmd, pattern, acc_email):
    # Update access key location for google storage bucket access
    boto_config_file = '%s/%s.boto' % (BOTO_CONFIG_FOLDER, acc_email)
    if not os.path.exists(boto_config_file):
        raise Exception("Config file not present at mentioned location")
    os.environ['BOTO_CONFIG'] = boto_config_file

    apps_gbucked_file_data = OrderedDict()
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

    return apps_gbucked_file_data


def downloadOverviewLogFilesBasedOnLastDBUpdate(acc_email, db_packages_last_update, apps_gbucked_file_data, logger):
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
            # 1. App doesn't exists in table "eg_android_app_packages"
            # 2. App exists in table "eg_android_app_packages" but no insight exists in "eg_analytics_android_app_rating"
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


async def prepareDBRowsFromLogFiles(pool, acc_email, db_packages_last_update, download_files_ordered, android_specs, logger):
    log_dump_location = "%s/%s" % (LOG_DUMP_FOLDER, acc_email)
    if download_files_ordered is None:
        logger.info('No data passed for "download_files_ordered". Reading from local cached file')
        with open('%s/download_files_ordered.dat' % log_dump_location, 'rb') as f:
            download_files_ordered = pickle.load(f)

    init_dict_ds = {x[1]: None for x in android_specs}
    current_update_time = datetime.utcnow().replace(tzinfo=timezone.utc)
    new_rows_to_insert_in_db = []

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_googleplay_dev_accounts WHERE acc_email=$1;"
        acc_email_id = await connection.fetchval(q, acc_email)
        if not acc_email_id:
            async with connection.transaction():
                q = "INSERT INTO eg_googleplay_dev_accounts(acc_email) VALUES($1) RETURNING ID;"
                acc_email_id = await connection.fetchval(q, acc_email)

        for package_name, report_files_ds in download_files_ordered.items():
            if package_name not in db_packages_last_update:
                # Insert device in table "eg_android_app_packages" and retrieve ID
                logger.info('"%s" app non-exitent in database. Inserted new' % package_name)
                async with connection.transaction():
                    q = "INSERT INTO eg_android_app_packages(google_dev_account_id, package_name) VALUES($1, $2) RETURNING ID;"
                    app_package_id = await connection.fetchval(q, acc_email_id, package_name)
            else:
                # Retrieve id of the app
                q = "SELECT ID, google_dev_account_id FROM eg_android_app_packages WHERE package_name=$1;"
                res = await connection.fetchrow(q, package_name)
                app_package_id, google_dev_account_id = res['id'], res['google_dev_account_id']

                if google_dev_account_id is None:
                    # The value of "google_dev_account_id" for a package is null if the entry for the package is created by "getDeviceIdsUsingXDAHeaders()".
                    async with connection.transaction():
                        q = "UPDATE eg_android_app_packages SET google_dev_account_id=$1 WHERE ID=$2;"
                        await connection.execute(q, acc_email_id, app_package_id)

            # Update insight from files into table
            db_last_update = db_packages_last_update.get(package_name)

            # data structure to store package data index by date
            app_data_structure = OrderedDict()
            def readGCPFileData(file_path):
                """
                This function is used to read app rating files and based on the data of file it will update app_data_structure according to RATING_SPECS
                """
                with open(file_path, 'r', encoding='utf-16') as f:      # GCP bucket files are 'utf-16'
                    reader = csv.DictReader(f)
                    for row in reader:
                        # As the dump is generated at the end of day make sure to append that in the timestamp as it won't be present by default,
                        # and make the timestamp timezone aware
                        row['Date'] += " 23:59:59"
                        row['Date'] = datetime.strptime(row['Date'], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone(GCP_BUCKET_TIMEZONE_OFFSET))
                        if db_last_update and db_last_update >= row['Date']:
                            # Because we have the month file, we need to skip data rows until we get to the current date
                            logger.info('Skipping row data for app "%s" for date %s (Last Update: %s)' % (package_name, row['Date'], db_last_update))
                            continue

                        if row['Date'] not in app_data_structure:
                            app_data_structure[row['Date']] = init_dict_ds.copy()

                        for key in android_specs:
                            if row[key[0]].isdigit():
                                row[key[0]] = int(row[key[0]])
                            elif row[key[0]] == "NA":
                                row[key[0]] = None
                            else:
                                row[key[0]] = float(row[key[0]])
                            app_data_structure[row['Date']][key[1]] = row[key[0]]

            for report in report_files_ds:
                file_path = "%s/%s" % (log_dump_location, os.path.basename(report[1]))
                readGCPFileData(file_path)

            for date, row in app_data_structure.items():
                # Append the recent entries
                logger.info('New row data for app "%s" for date: %s' % (package_name, date))
                data_rows = [app_package_id, date, current_update_time] + [row[key[1]] for key in android_specs]
                new_rows_to_insert_in_db.append(data_rows)

    return new_rows_to_insert_in_db