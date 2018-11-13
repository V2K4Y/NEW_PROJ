from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg, asyncio

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


import sys
from datetime import datetime
from dateutil import tz


async def getPrestigiousNonPrestigiousIds(pool):
    PREST_EXAMS = ['Civil Services', 'Engineering Entrance', 'Medical']
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Prestigious: Get L0 id from L0 name
            q = "SELECT ID FROM eg_exams WHERE exam_name=ANY(array%s) AND level=0;" % PREST_EXAMS
            L0_ids = await connection.fetch(q)
            # L0 name uniqueness check (saves the cases when package name has been typed wrongly, or got changed in future)
            if len(L0_ids) != len(PREST_EXAMS):
                print('L0 uniqueness check failed')
                sys.exit()
            PREST_EXAMS_L0_IDS = [l['id'] for l in L0_ids]

            # Non-Prestigious: Get L0_ids
            q = "SELECT ID, exam_name FROM eg_exams WHERE ID != ALL($1::int[]) AND level=0;"
            L0_ids = await connection.fetch(q, PREST_EXAMS_L0_IDS)
            NON_PREST_EXAMS_L0_IDS = [l['id'] for l in L0_ids]
    return PREST_EXAMS_L0_IDS, NON_PREST_EXAMS_L0_IDS


async def insert_into_eg_coupongroup_package_map_l0(connection, GID, L0_id, validity):
    # Get package id
    q = "SELECT ID FROM eg_exam_packages WHERE level_applicable=0 AND exam_id=$1 AND validity=$2;"
    packages = await connection.fetch(q, L0_id, validity)
    if len(packages) > 1:
        print('>> ERROR: MULTIPLE PACKAGES FOUND, L0_id: {0} & validity: {1}'.format(L0_id, validity))
        print(packages)
        sys.exit()
    elif len(packages) == 0:
        print('>> ERROR: NO PACKAGE FOUND, L0_id: {0} & validity: {1}'.format(L0_id, validity))
        print('L0 packages need to be created for this L0_id.')
        return

    # Update eg_coupongroup_package_map
    q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
    await connection.execute(q, GID, packages[0]['id'])


async def create_coupongroup(pool, L0_ids, group_name, group_code, description, date_created, validity, db_commit):
    print('>> Generating Group: {1}  -->  {0}'.format(group_name, group_code))
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
                print(' | Updated table: eg_coupon_groups')
                for L0_id in L0_ids:
                    await insert_into_eg_coupongroup_package_map_l0(connection, GID, L0_id, validity)
                print(' | Updated table: eg_coupongroup_package_map')
                print(' | Group successfully created')
            else:
                print(' | No DB_Commit')


async def main_type_3(db_commit):
    '''
    For creating the group: 1000, 1001, 1002, 1003, 9000, 9001, 9002, 9003
    '''

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    date_created = "27/Oct/2018 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC')) 
    #####################################################

    PREST_EXAMS_L0_IDS, NON_PREST_EXAMS_L0_IDS = await getPrestigiousNonPrestigiousIds(pool)
    print('\nPrestigious Ids     :', len(PREST_EXAMS_L0_IDS))
    print('Non-Prestigious ids :', len(NON_PREST_EXAMS_L0_IDS))
    print('Creation Date       :', date_created, '\n')

    # Coupon Groups (1000 - 1003, 9000 - 9003)
    #####################################################
    # Prestigious 1 month  - group_code: 1000
    # Testing Prestigious 1 month  - group_code: 9000
    group_name = 'Testing Category Prestigious 1 month'
    group_code = '9000'
    description = "Testing Category: This covers the exam packages of prestigious category for 1 month duration."
    validity = 30
    # Create group
    await create_coupongroup(pool, PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################

    #####################################################
    # Prestigious 12 month - group_code: 1001
    # Testing Prestigious 12 month - group_code: 9001
    group_name = 'Testing Category Prestigious 12 month'
    group_code = '9001'
    description = "Testing Category: This covers the exam packages of prestigious category for 12 month duration."
    validity = 365
    # Create group
    await create_coupongroup(pool, PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################

    #####################################################
    # Non-Prestigious 1 month - group_code: 1002
    # Testing Non-Prestigious 1 month - group_code: 9002
    group_name = 'Testing Category Non-Prestigious 1 month'
    group_code = '9002'
    description = "Testing Category: This covers the exam packages of non-prestigious category for 12 month duration."
    validity = 30
    # Create group
    await create_coupongroup(pool, NON_PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################

    #####################################################
    # Non-Prestigious 12 month - group_code: 1003
    # Testing Non-Prestigious 12 month - group_code: 9003
    group_name = 'Testing Category Non-Prestigious 12 month'
    group_code = '9003'
    description = "Testing Category: This covers the exam packages of non-prestigious category for 12 month duration."
    validity = 365
    # Create group
    await create_coupongroup(pool, NON_PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################


async def main_type_4(db_commit):
    '''
    For creating the group: 1004, 1005, 9004, 9005
    '''

    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    date_created = "18/Nov/2018 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))
    #####################################################

    PREST_EXAMS_L0_IDS, NON_PREST_EXAMS_L0_IDS = await getPrestigiousNonPrestigiousIds(pool)
    print('\nPrestigious Ids     :', len(PREST_EXAMS_L0_IDS))
    print('Non-Prestigious ids :', len(NON_PREST_EXAMS_L0_IDS))
    print('Creation Date       :', date_created, '\n')


    # Coupon Groups (1004, 1005)
    #####################################################
    # Prestigious 1 month  - group_code: 1004
    group_name = 'Online Campaign, All Prestigious Exams, 1 month'
    group_code = '1004'
    description = "This covers all the prestigious exam packages at level 0, and holds Type 4 coupon. It can therefore be activated many number of times, but only ones per user."
    validity = 30
    # Create group
    await create_coupongroup(pool, PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################

    #####################################################
    # Non Prestigious 1 month  - group_code: 1005
    group_name = 'Online Campaign, All Non-Prestigious Exams, 1 month'
    group_code = '1005'
    description = "This covers all the non-prestigious exam packages at level 0, and holds Type 4 coupon. It can therefore be activated many number of times, but only ones per user."
    validity = 30
    # Create group
    await create_coupongroup(pool, NON_PREST_EXAMS_L0_IDS, group_name, group_code, description, date_created, validity, db_commit)
    #####################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main_type_4(db_commit=False))