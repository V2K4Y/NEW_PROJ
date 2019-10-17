import os, re
from dotenv import load_dotenv
import asyncpg, asyncio


dotenv_path = os.path.join('../..', '.env')
load_dotenv(dotenv_path)


PG_CONFIG = {
    'user': os.getenv('DB_USER'),
    'pass': os.getenv('DB_PASS'),
    'host': os.getenv('DB_HOST'),
    'database': os.getenv('DB_NAME'),
    'port': os.getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'], PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


LOCAL_EG_TABLES_TO_UPDATE = [
    'eg_%s_signup_temp_session',
    'eg_%s_users',
    'eg_%s_payment_temp_session',
    'eg_%s_payment_transactions',
    'eg_%s_report_question',
]


# Pattern for andriod device - `android | version_number | package_name`
ANDROID_PATTERN = r'android \| (.*) \| (.*)'
UNKNOWN_DEVICE_KEYWORD = 'unknown_device'


async def updateDeviceTableAndAppVersionTableData(pool, eg_hosttable_prefix):
    """
    Populate `eg_android_app_packages` and `eg_android_app_package_versions` from each existing tables
    which has `xda_device` as a column.
    """
    device_list = set()

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Aggregate android package id & name mapping to prevent DB calls during column update
            q = "SELECT ID, package_name FROM eg_android_app_packages;"
            res = await connection.fetch(q)
            android_package_id_map = { _['package_name']: _['id'] for _ in res }

            print('    | Scanning local tables to find new android devices')
            for eg_table in LOCAL_EG_TABLES_TO_UPDATE:
                eg_table = eg_table % eg_hosttable_prefix
                q = "SELECT DISTINCT xda_device FROM %s;" % eg_table
                res = await connection.fetch(q)
                for x in res:
                    device = x['xda_device'].strip()
                    if device == "":
                        device = UNKNOWN_DEVICE_KEYWORD
                    device_list.add(device)

            new_rows_to_app_package_version_table = []
            for device_name in device_list:
                match = re.search(ANDROID_PATTERN, device_name)
                if match:
                    # CASE: android
                    device_name = 'android'
                    version_number = int(match.group(1))
                    package_name = match.group(2)

                    android_app_package_id = android_package_id_map.get(package_name, None)
                    if android_app_package_id is None:
                        q = "INSERT INTO eg_android_app_packages(package_name, origin_wl_id) VALUES($1, $2) RETURNING ID;"
                        android_app_package_id = await connection.fetchval(q, package_name, eg_hosttable_prefix)
                        android_package_id_map[package_name] = android_app_package_id
                    else:
                        q = "UPDATE eg_android_app_packages SET origin_wl_id=$1 WHERE ID=$2;"
                        await connection.execute(q, eg_hosttable_prefix, android_app_package_id)
                    new_rows_to_app_package_version_table.append([android_app_package_id, version_number])

            print('    | New android devices:', len(new_rows_to_app_package_version_table))
            # Insert rows to eg_android_app_package_versions
            q = '''
                INSERT INTO eg_android_app_package_versions
                    (app_package_id, version_number)
                VALUES ($1, $2)
                ON CONFLICT(app_package_id, version_number)
                DO NOTHING;
                '''
            await connection.executemany(q, new_rows_to_app_package_version_table)


async def updateSchemaAndReorganizeLocalTablesDeviceData(pool, eg_hosttable_prefix):
    """
    Update all tables which are linked to eg_xda_devices and eg_android_app_package_versions.
    """
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Aggregate xda devices id & name mapping to prevent DB calls during column update
            q = "SELECT ID, device_name FROM eg_xda_devices;"
            res = await connection.fetch(q)
            xda_device_id_map = { _['device_name']: _['id'] for _ in res }

            # Aggregate android app package version id, package name & version number mapping to prevent DB calls during column update
            q = '''
                SELECT APV.ID, GPA.package_name, APV.version_number
                FROM eg_android_app_package_versions AS APV
                INNER JOIN eg_android_app_packages AS GPA ON GPA.ID=APV.app_package_id;
                '''
            res = await connection.fetch(q)
            android_app_package_version_map = {(_['package_name'], _['version_number']): _['id'] for _ in res}

            for eg_table in LOCAL_EG_TABLES_TO_UPDATE:
                eg_table = eg_table % eg_hosttable_prefix
                print('    | Updating schema and reorganizing data in table:', eg_table)

                # add android_app_package_version_id and xda_device_id column to table
                q = '''
                    ALTER TABLE %s
                        ADD COLUMN xda_device_id INTEGER,
                        ADD COLUMN android_app_package_version_id INTEGER,
                        ADD FOREIGN KEY (xda_device_id) REFERENCES eg_xda_devices(ID),
                        ADD FOREIGN KEY (android_app_package_version_id) REFERENCES eg_android_app_package_versions(ID);
                    ''' % eg_table
                await connection.execute(q)

                q = "SELECT ID, xda_device FROM %s;" % eg_table
                res = await connection.fetch(q)
                update_rows = []
                for x in res:
                    xda_device = x['xda_device'].strip()
                    match = re.search(ANDROID_PATTERN, xda_device)

                    xda_device_id = None                                                                # id of sso, web_desktop, web_mobile, android from eg_xda_devices
                    android_app_package_version_id = None                                               # id of app version of given package name in case of android devices

                    if match:
                        device_name = 'android'
                        version_number = int(match.group(1))
                        package_name = match.group(2)
                        xda_device_id = xda_device_id_map[device_name]
                        android_app_package_version_id = android_app_package_version_map.get((package_name, version_number), None)
                    else:
                        if xda_device == '':
                            xda_device = UNKNOWN_DEVICE_KEYWORD
                        xda_device_id = xda_device_id_map[xda_device]

                    # Append row to update_rows list
                    update_rows.append([xda_device_id, android_app_package_version_id, x['id']])

                q = '''
                    UPDATE %s
                    SET
                        xda_device_id=$1,
                        android_app_package_version_id=$2
                    WHERE id=$3;
                    ''' % eg_table
                await connection.executemany(q, update_rows)

                # Alter local table and add NOT NULL constraint to xda_device_id and DROP column xda_device.
                q = '''
                    ALTER TABLE %s
                        ALTER COLUMN xda_device_id SET NOT NULL,
                        DROP COLUMN xda_device;
                    ''' % eg_table
                await connection.execute(q)


async def updateDeviceTableAndAppVersionTableSchema(connection):
    """
    This function will ALTER `eg_googleplay_android_apps` and `eg_googleplay_android_apps_insight`
    and CREATE `eg_xda_devices` and `eg_android_app_package_versions`.
    """
    async with connection.transaction():
        #########################################################################################
        print("Alter table: eg_googleplay_android_apps --> eg_android_app_packages")
        q = "ALTER TABLE eg_googleplay_android_apps RENAME TO eg_android_app_packages;"
        await connection.execute(q)
        q = '''
            ALTER TABLE eg_android_app_packages
                DROP COLUMN acccount_id,
                DROP curr_app_version,
                ADD COLUMN google_dev_account_id INTEGER REFERENCES eg_googleplay_dev_accounts(ID),
                ADD COLUMN origin_wl_id INTEGER REFERENCES eg_whitelabel_clients(ID),
                ADD COLUMN package_type NUMERIC(1);
            '''
        await connection.execute(q)
        q = "ALTER TABLE eg_android_app_packages RENAME COLUMN android_package_name TO package_name;"
        await connection.execute(q)
        q = "ALTER TABLE eg_googleplay_android_apps_insight RENAME TO eg_android_app_package_insights;"
        await connection.execute(q)
        q = "ALTER TABLE eg_android_app_package_insights RENAME COLUMN android_app_id TO app_package_id;"
        await connection.execute(q)
        #########################################################################################

        #########################################################################################
        print("Create new table: eg_android_app_package_versions")
        q = '''
            CREATE TABLE eg_android_app_package_versions (
                ID SERIAL NOT NULL,
                app_package_id INTEGER NOT NULL,
                version_number INTEGER NOT NULL,
                first_use_date TIMESTAMP WITH TIME ZONE DEFAULT (now() AT TIME ZONE 'UTC'),
                PRIMARY KEY(ID),
                UNIQUE(app_package_id, version_number),
                FOREIGN KEY (app_package_id) REFERENCES eg_android_app_packages(ID)
            );
            '''
        await connection.execute(q)
        #########################################################################################


async def createUpdateXDADeviceTable(connection):
    """
    Populate eg_xda_devices with values ('android', 'web_desktop', 'web_mobile', 'sso', 'unknown_device')
    """
    #########################################################################################
    print("Create new table: eg_xda_devices")
    q = '''
        CREATE TABLE eg_xda_devices (
            ID SERIAL NOT NULL,
            device_name VARCHAR(255) UNIQUE NOT NULL,
            PRIMARY KEY(ID)
        );
        '''
    await connection.execute(q)
    #########################################################################################

    #########################################################################################
    print("Update table eg_xda_devices with default devices")
    xda_devices = [['android'], ['web_desktop'], ['web_mobile'], ['sso'], ['unknown_device']]
    async with connection.transaction():
        q = "INSERT INTO eg_xda_devices(device_name) VALUES($1);"
        await connection.executemany(q, xda_devices)
    #########################################################################################


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # STEP 1: Add update new table "eg_xda_devices"
            await createUpdateXDADeviceTable(connection)
            # STEP 2: Update table schema for "eg_googleplay_android_apps" and "eg_googleplay_android_apps_insight"
            await updateDeviceTableAndAppVersionTableSchema(connection)

        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

    # Update & re-organize schema and data in local tables for all whitelabel clients.
    # While carrying out the opetrations, do it in individual "transactional" by passing "pools", and
    # not even using old connections so that individual tables are locked for the least time.
    for wlc in wl_clients:
        print('\nUpdating for client: %s' % wlc['domain'])
        # STEP 3: Update data for tables "eg_googleplay_android_apps" and "eg_googleplay_android_apps_insight"
        await updateDeviceTableAndAppVersionTableData(pool, wlc['id'])
        # STEP 4: Update schema and reorganize data for tables defined in "LOCAL_EG_TABLES_TO_UPDATE"
        await updateSchemaAndReorganizeLocalTablesDeviceData(pool, wlc['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())