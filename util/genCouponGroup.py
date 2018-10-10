from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists

dotenv_path = join(dirname(__file__), '../.env')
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


async def insert_into_eg_coupongroup_package_map(pool, L1_id, GID, max_discount, validity):
    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get all the L2's for the given L1
            q = "SELECT ID FROM eg_exams WHERE parent_id=$1 AND level=2;"
            L2_ids = [i['id'] for i in await connection.fetch(q, L1_id)]
            print(' |', L1_id, '|', validity)
            print(' |', L2_ids)

            # Get all the packages applicable on these L2
            #    > They should be more than Rs. 1 s as to avoid Re. 1 special package (package visibility is not taken because there are some non-visible legit L1 packages)
            #    > They should have the same 'validity'
            #    > And 'max_discount' & 'price' is tallied later to see the nuiances in logic
            q = '''
            SELECT
                EPM.package_id, EP.price, EP.validity, EPM.L2_id
            FROM
                eg_exam_packages AS EP
            INNER JOIN (
                SELECT
                    DISTINCT ON (EPMX.package_id) EPMX.package_id, EPMX.exam_id AS L2_id
                FROM
                    eg_examid_package_map AS EPMX
                WHERE
                    EPMX.exam_id = ANY($1::int[])
                ) AS EPM
            ON
                EP.ID = EPM.package_id
            WHERE
                EP.validity = $2
            AND 
                EP.price > 1;
            '''
            package_ids = await connection.fetch(q, L2_ids, validity)

    '''
    Get the package corresponding to L1_id from 'eg_examid_package_map' which are more than 1 Rs.
    Here the check is not that of visibility because prestigious 1 month are also set to be invisible.
    So below check are followed:
        1. When an L2_id is picked from 'eg_examid_package_map', it can have a package associated with both L2 or L1.
            So we need to associate the coupon with packages that correspond to L1_id only
            And the way we diferentiate between an L1 / L2 package is by price. For the same time, L1 will cost more than L2.
    '''
    for pack in package_ids:
        print(' | PACK (L0_Id = %s:' % L1_id, pack)

    PID = max(package_ids, key=lambda x:x['price'])
    print(' >> MAX:', PID, '\n')

    if PID['price'] != max_discount:
        print('max_discount error: coupon discount =', max_discount)
        sys.exit()
    
    # Insert into 'eg_coupongroup_package_map'
    if GID is not None:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                await connection.execute(q, GID, PID['package_id'])


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    # Prestigious Exams
    PREST_EXAMS = {
        'Civil Services': ['Civil Services (Prelims)'],
        'Engineering Entrance': ['Engineering All India'],
        'Medical': ['UG Medical Entrance (NEET, AIIMS, JIPMER)']
    }
    #####################################################
    # This converst the above PRES_EXAMS L1 names into their ids
    PREST_EXAMS_L1_IDS = []
    NON_PREST_EXAMS_L1_IDS = []

    async with pool.acquire() as connection:
        async with connection.transaction():
            for L0_name, L1_names in PREST_EXAMS.items():
                # Prestigious: Get L0 id from L0 name
                q = "SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0;"
                L0_id = await connection.fetch(q, L0_name)
                # L0 name uniqueness check (saves the cases when package name has been typed wrongly, or got changed in future)
                if len(L0_id) == 1:
                    L0_id = L0_id[0]['id']
                else:
                    print('L0 uniqueness check failed')
                    sys.exit()
                
                # Prestigious: Get the L1 id from L1 name
                for L1_name in L1_names:
                    q = "SELECT ID FROM eg_exams WHERE exam_name=$1 AND parent_id=$2 AND level=1;"
                    L1_id = await connection.fetch(q, L1_name, L0_id)
                    # L1 name uniqueness check (saves the cases when package name has typed wrongly, or got changed in future)
                    if len(L1_id) == 1:
                        L1_id = L1_id[0]['id']
                    else:
                        print('L1 uniqueness check failed')
                        sys.exit()
                    PREST_EXAMS_L1_IDS.append(L1_id)
                
            # Non-Prestigious: Get L1_ids
            print(PREST_EXAMS_L1_IDS)
            q = "SELECT ID, exam_name FROM eg_exams WHERE ID != ALL($1::int[]) AND level=1;"
            res = await connection.fetch(q, PREST_EXAMS_L1_IDS)
            for r in res:
                if r['exam_name'] not in ['NTSE / NSEJS', 'Math & Science Olympiads', 'IPM Olympiads (All India Open Mathematics Scholarship Exam)']:
                    NON_PREST_EXAMS_L1_IDS.append(r['id'])

    print('Pres ids:', len(PREST_EXAMS_L1_IDS))
    print('Non-Pres ids:', len(NON_PREST_EXAMS_L1_IDS))
    #####################################################

    #####################################################
    # Prestigious 1 month  - group_code: 1000
    group_name = 'Prestigious 1 month'
    group_code = '1000'
    description = "This covers the exam packages of prestigious category for 1 month duration."
    max_discount = 199
    validity = 30
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, description) VALUES ($1, $2, $3) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L1_id in PREST_EXAMS_L1_IDS:
        await insert_into_eg_coupongroup_package_map(pool, L1_id, GID, max_discount, validity)
    #####################################################

    #####################################################
    # Prestigious 12 month - group_code: 1001
    group_name = 'Prestigious 12 month'
    group_code = '1001'
    description = "This covers the exam packages of prestigious category for 12 month duration."
    max_discount = 699
    validity = 365
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, description) VALUES ($1, $2, $3) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L1_id in PREST_EXAMS_L1_IDS:
        await insert_into_eg_coupongroup_package_map(pool, L1_id, GID, max_discount, validity)
    #####################################################

    #####################################################
    # Non-Prestigious 1 month - group_code: 1003
    group_name = 'Non-Prestigious 1 month'
    group_code = '1002'
    description = "This covers the exam packages of non-prestigious category for 12 month duration."
    max_discount = 149
    validity = 30
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, description) VALUES ($1, $2, $3) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L1_id in NON_PREST_EXAMS_L1_IDS:
        await insert_into_eg_coupongroup_package_map(pool, L1_id, GID, max_discount, validity)
    #####################################################

    #####################################################
    # Non-Prestigious 12 month - group_code: 1004
    group_name = 'Non-Prestigious 12 month'
    group_code = '1003'
    description = "This covers the exam packages of non-prestigious category for 12 month duration."
    max_discount = 549
    validity = 365
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "INSERT INTO eg_coupon_groups (group_name, group_code, description) VALUES ($1, $2, $3) RETURNING ID;"
            if db_commit:
                GID = await connection.fetchval(q, group_name, group_code, description)
            else:
                GID = None
    # Insert into 'eg_coupongroup_package_map'
    for L1_id in NON_PREST_EXAMS_L1_IDS:
        await insert_into_eg_coupongroup_package_map(pool, L1_id, GID, max_discount, validity)
    #####################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))