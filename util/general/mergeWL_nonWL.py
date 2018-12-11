'''
The objective of this script is to merge the independant operating original testseries database with the whitelabel.
At the time of writing this they are know as:
    > edugorilla_db
    > edugorilla_db_wl_test

Its a very crucial script & will be run ones in its lifetime.
The world will never get to know about it, but the existece will.
And it will shine till eternity, and so will be the spirits of people who breathed with it, ones in their lifetime.
'''

'''
This builds on the strong foundation already set forward by "syc_orig_db_wl_db.py" & "move_eg_tests_to_lang_acrchitecture.py".
It happens in 2 phases, and its listed below:
    PHASE 1
    =======
    Copy all the data from TABLE "edugorilla_db" and keep in memory.

    PHASE 2
    =======

    1. GLOBAL SCHEMA CHANGES
        Global table changes
            >> ADD  : "lang_suported" in "eg_test_meta"
            >> ALTER: "origin_source" in "eg_test_meta" varchar(5)
    
        (global changes should happen first, then rewrite/insert and finally local schema changes as they first depend on global)



    2. GLOBAL TABLES INSERT / REWRITE
        Rewrite the data in following global tables in database "edugorilla_db_wl_test" from "edugorilla_db". Insert if it doesn't exist.
            > eg_exams
            > eg_sections
            > eg_tests
            > eg_test_meta
            > eg_exam_packages
            > eg_examid_package_map
            > eg_coupons (Only Used)

    3. LOCAL SCHEMA CHANGES
            a) ALTER local table
                >> ADD  : "default_language" in table "eg_user_report" for all clients and update with proper values
            b) Update the local tests given by students with default language value
            c) Finalize local schema change by setting NOT NULL

    4. Delete the known test-metas for which tests are missing

    5. Finalize global schema changes

    6. Truncate the target table

    7. MOVE CURRENT DATA INTO TARGET TABLE
        The target table ID for us will be 1 in "edugorilla_db_wl_test".
        So all the existing data for users & purchases from database "edugorilla_db" will be moved into the target.
        This implies moving following data:
            > eg_users
            > eg_usermeta
            > eg_user_report
            > eg_user_id_package_map
            > eg_test_session
            > eg_signup_temp_session
            > eg_ranker
            > eg_coupons
            > eg_payment_transactions
            > eg_payment_temp_session
            > eg_login_session
    
    8. Update the origin_source with code "2" to "1". Otherwise the content_team wouldn't be able to edit their own uploaded data.
       ("2" was a legacy code choosen even before the idea of white label was conceived)
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy
from collections import OrderedDict
import json

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

def updateDSN(config):
    config['dsn'] = "postgres://%s:%s@%s:%s/%s" % (config['user'], config['pass'],
                                                  config['host'], config['port'], config['database'])

TABLE_WITHOUT_ID = ['eg_ranker']

async def main():
    original_db = 'edugorilla_db'
    target_db = 'edugorilla_db_wl_test'
    eg_hosttable_prefix = 1

    original_db = 'edugorilla_db_2'
    target_db = 'edugorilla_db'

    ############################################################################################################################################
    # PHASE 1
    print('=========================\nPHASE 1\n')
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = original_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    print('>> original_db:', original_db)

    DS_globals_list = ['eg_exams', 'eg_sections', 'eg_tests',  'eg_test_meta', 'eg_exam_packages', 'eg_examid_package_map']
    DS_locals_list = ['eg_users', 'eg_usermeta', 'eg_user_report', 'eg_coupons', 'eg_payment_transactions', 'eg_user_id_package_map', 'eg_test_session', 'eg_signup_temp_session', 'eg_ranker', 'eg_payment_temp_session', 'eg_login_session']

    DS_globals, DS_locals = OrderedDict(), OrderedDict()
    for _ in DS_globals_list:
        DS_globals[_] = None
    for _ in DS_locals_list:
        DS_locals[_] = None

    async def copy_table(table_name):
        # For the table 'eg_coupons' only move those that have been used (rest allotment will happen later)
        if table_name == 'eg_coupons':
            q = "SELECT * FROM eg_coupons WHERE ID IN (SELECT coupon_id FROM eg_payment_transactions);"
        else:
            # Order by is important as circular refernce will throw error, if parent_id is non-existent
            q = "SELECT * FROM %s;" % (table_name + (" ORDER BY ID" if table_name not in TABLE_WITHOUT_ID else ""))
        res = await connection.fetch(q)
        print(' | Dumped %s' % table_name)
        return res

    async with pool.acquire() as connection:
        async with connection.transaction():
            for table_name in DS_locals.keys():
                DS_locals[table_name] = await copy_table(table_name)
            for table_name in DS_globals.keys():
                DS_globals[table_name] = await copy_table(table_name)
    ############################################################################################################################################
    
    ############################################################################################################################################
    # PHASE 2
    print('\n\n=========================\nPHASE 2\n')
    print('>> target_db:', target_db)
    pg_local_config = deepcopy(PG_CONFIG)
    pg_local_config['database'] = target_db
    updateDSN(pg_local_config)
    pool = await asyncpg.create_pool(pg_local_config['dsn'])

    async def rewrite_insert(connection, table_name, data, pu=False):
        print(' | Started insert / rewrite for %s' % table_name)
        table_cols = list(data[0].keys())
        update_string = ["%s = $%s" % (name, idx+1) for idx, name in enumerate(table_cols)]
        insert_string = ["$%s" % (idx+1) for idx in range(len(table_cols))]
        print('    #', update_string, '<-->', insert_string)
        count_update, count_insert = 0, 0
        for row in data:
            vals = [row[col] for col in table_cols]
            if table_name == "eg_%s_ranker" % eg_hosttable_prefix:
                # These tables don't have ID column
                q = "SELECT COUNT(1) FROM %s WHERE user_id=$1 AND test_id=$2;" % table_name
                update_needed = await connection.fetchval(q, row['user_id'], row['test_id'])
            else:
                q = "SELECT COUNT(1) FROM %s WHERE ID=$1;" % table_name
                update_needed = await connection.fetchval(q, row['id'])
            if update_needed:
                if pu and table_name != "eg_%s_ranker" % eg_hosttable_prefix:
                    q = "SELECT * FROM %s WHERE ID=$1;" % table_name
                    print(await connection.fetch(q, row['id']))
                # UPDATE
                q = "UPDATE %s SET %s WHERE ID=$%s;" % (table_name, ','.join(update_string), len(table_cols)+1)
                await connection.execute(q, *vals, row['id'])
                count_update += 1
            else:
                # INSERT
                q = "INSERT INTO %s(%s) VALUES(%s);" % (table_name, ','.join(table_cols), ','.join(insert_string))
                await connection.execute(q, *vals)
                count_insert += 1
        print('    # INSERTS, UPDATES: (%s, %s)' % (count_insert, count_update))

    async with pool.acquire() as connection:
        async with connection.transaction():
            # GLOBAL SCHEMA CHANGES (global changes should happen first, then rewrite/insert and finally local schema changes as they first depend on global)
            q = "ALTER TABLE eg_test_meta ALTER COLUMN origin_source TYPE VARCHAR(5);"
            await connection.execute(q)
            print('>> ALTERED eg_test_meta ALTERED column origin_source TYPE VARCHAR(5)')

            q = "ALTER TABLE eg_test_meta ADD COLUMN lang_supported VARCHAR(45);"
            await connection.execute(q)
            print('>> ALTERED eg_test_meta ADD COLUMN lang_supported')

            # GLOBAL TABLES INSERT / REWRITE
            print('>> GLOBAL TABLE INSERT / REWRITE')
            for table_name, data in DS_globals.items():
                await rewrite_insert(connection, table_name, data)

            # LOCAL SCHEMA CHANGES
            print('\n>> LOCAL SCHEMA CHANGES & UPDATES')
            wl_clients = await connection.fetch("SELECT ID FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                print(' | Updating FOR eg_%s_user_report' % wlc['id'])
                q = "ALTER TABLE eg_%s_user_report ADD COLUMN default_language VARCHAR(5);" % wlc['id']
                await connection.execute(q)
                print('   # ADD COLUMN default_language')

                # Update the local tests given by students with default value
                q = "SELECT id AS report_id, test_id FROM eg_%s_user_report;" % wlc['id']
                report_test_ids = await connection.fetch(q)

                # Generate test_id & default language map
                q = "SELECT ID AS test_id, lang_supported FROM eg_test_meta WHERE ID = ANY($1::int[]);"
                dl_list = await connection.fetch(q, [rti['test_id'] for rti in report_test_ids])
                dl_map = {_['test_id']: json.loads(_['lang_supported']) for _ in dl_list}

                # Update default language for tests using the map
                local_update_ds = [[dl_map[_['test_id']][0], _['report_id']] for _ in report_test_ids]
                q = "UPDATE eg_%s_user_report SET default_language=$1 WHERE ID=$2;" % wlc['id']
                await connection.executemany(q, local_update_ds)
                print('   # UPADTED default_language for %s tests' % len(report_test_ids))

                # FINAL SCHEMA CHANGE
                q = "ALTER TABLE eg_%s_user_report ALTER COLUMN default_language SET NOT NULL;" % wlc['id']
                await connection.execute(q)
                print('   # FINALIZED NOT NULL SCHEMA')

            # DELETE THE KNOWN TEST-METAS FOR WHICH TESTS ARE MISSING
            MTM = [10461, 10470, 10483, 10488, 10532]
            await connection.execute("DELETE FROM eg_test_meta WHERE ID = ANY($1::int[]);", MTM)

            # FINALIZE GLOBAL SCHEMA CHANGES
            q = "ALTER TABLE eg_test_meta ALTER COLUMN lang_supported SET NOT NULL;"
            await connection.execute(q)
            print('\n>> FINALIZED NOT NULL SCHEMA FOR eg_test_meta')

            # TRUNCATE THE TARGET TABLE
            q = "TRUNCATE eg_{0}_users, eg_{0}_usermeta, eg_{0}_user_report, eg_{0}_user_id_package_map, eg_{0}_test_session, \
                eg_{0}_signup_temp_session, eg_{0}_ranker, eg_{0}_payment_transactions, eg_{0}_payment_temp_session, \
                eg_{0}_login_session, eg_{0}_exam_subscription, eg_{0}_section_subscription, eg_{0}_exam_package_wl_client, \
                eg_{0}_report_question, eg_{0}_coupons;".format(eg_hosttable_prefix)
            await connection.execute(q)
            print(">> TRUNCATED TARGET eg_hosttable_prefix:", eg_hosttable_prefix)

            # MOVE CURRENT DATA INTO TARGET TABLE
            print('>> LOCAL TABLE INSERT / REWRITE')
            for table_name, data in DS_locals.items():
                target_table_name = table_name.replace("eg_", "eg_%s_" % eg_hosttable_prefix)
                await rewrite_insert(connection, target_table_name, data, True)
            
            # UPDATE ORIGIN SOURCE FOR CONTENT TEAM UPLOADED DATA
            q = "UPDATE eg_test_meta SET origin_source=$1 WHERE origin_source='2'"
            await connection.execute(q, str(eg_hosttable_prefix))

    ############################################################################################################################################

if __name__ == '__main__':
    if 0:
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main())