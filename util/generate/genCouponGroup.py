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


async def insert_into_eg_coupongroup_package_map(pool, GID, L0_id, validity):
    # GID will be None, when db_commit=False.
    if GID is None:
        return
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get package id
            q = "SELECT ID FROM eg_exam_packages WHERE level_applicable=0 AND exam_id=$1 AND validity=$2;"
            packages = await connection.fetch(q, L0_id, validity)
            if len(packages) != 1:
                print('ERROR: MULTIPLE PACKAGE FOUND')
                sys.exit()
            # Update eg_coupongroup_package_map
            q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
            await connection.execute(q, GID, packages[0]['id'])


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Prestigious Exams
    PREST_EXAMS = ['Civil Services', 'Engineering Entrance', 'Medical']
    date_created = "27/Oct/2018 12:00:00 AM"
    date_created = datetime.strptime(date_created, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC')) 
    #####################################################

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

    print('Pres ids:', len(PREST_EXAMS_L0_IDS))
    print('Non-Pres ids:', len(NON_PREST_EXAMS_L0_IDS))
    #####################################################

    # Testing Coupon Group (9xxx)
    #####################################################
    # Prestigious 1 month  - group_code: 1000
    group_name = 'Testing Category Prestigious 1 month'
    group_code = '9000'
    description = "Testing Category: This covers the exam packages of prestigious category for 1 month duration."
    validity = 30
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L0_id in PREST_EXAMS_L0_IDS:
        await insert_into_eg_coupongroup_package_map(pool, GID, L0_id, validity)
    #####################################################

    #####################################################
    # Prestigious 12 month - group_code: 1001
    group_name = 'Testing Category Prestigious 12 month'
    group_code = '9001'
    description = "Testing Category: This covers the exam packages of prestigious category for 12 month duration."
    validity = 365
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L0_id in PREST_EXAMS_L0_IDS:
        await insert_into_eg_coupongroup_package_map(pool, GID, L0_id, validity)
    #####################################################

    #####################################################
    # Non-Prestigious 1 month - group_code: 1002
    group_name = 'Testing Category Non-Prestigious 1 month'
    group_code = '9002'
    description = "Testing Category: This covers the exam packages of non-prestigious category for 12 month duration."
    validity = 30
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L0_id in NON_PREST_EXAMS_L0_IDS:
        await insert_into_eg_coupongroup_package_map(pool, GID, L0_id, validity)
    #####################################################

    #####################################################
    # Non-Prestigious 12 month - group_code: 1003
    group_name = 'Testing Category Non-Prestigious 12 month'
    group_code = '9003'
    description = "Testing Category: This covers the exam packages of non-prestigious category for 12 month duration."
    validity = 365
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, date_created, description) VALUES ($1, $2, $3, $4) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, date_created, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L0_id in NON_PREST_EXAMS_L0_IDS:
        await insert_into_eg_coupongroup_package_map(pool, GID, L0_id, validity)
    #####################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))