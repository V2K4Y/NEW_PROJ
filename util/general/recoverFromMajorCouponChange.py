'''
The main idea behind this utlity was to recover from the situation that coupons went onto apply on L0,
instead of L1.

Thus all the coupons, coupon_groups, mappings & extra invisible packages created for it have to be deleted.
And new packages and groups have to be recreated. The algorithm followed by it is extensively documented, step by step.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, re, time, sys
import asyncio


PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}

PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def createPackL0(connection, L0_id, L0_name, pack_type, flavours):
    msg = "Buy the best online tests available for %s in the lowest price.<br>This will cover all the exams listed below:<br><ul>%s</ul>"
    L2_ids = []

    async with connection.transaction():
        q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=1 ORDER BY popularity;"
        L1s = await connection.fetch(q, L0_id)
        xx_1 = ""
        for L1 in L1s:
            q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
            L2_names = await connection.fetch(q, L1['id'])
            xx_2 = ""
            for L2_name in L2_names:
                xx_2 += "<li>%s</li>" % L2_name['exam_name']
                L2_ids.append(L2_name['id'])
            xx_1 += "<li><u>%s</u><ul>%s</ul></li>" % (L1['exam_name'], xx_2)
        msg = msg % (L0_name, xx_1)

    async with connection.transaction():
        for fl in flavours:
            # Update "eg_exam_packages"
            q = '''
                INSERT INTO
                    eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable, exam_id)
                VALUES
                    ($1, $2, $3, $4, $5, $6, $7, 0, $8)
                RETURNING
                    ID;
                '''
            pid = await connection.fetchval(q, L0_name, pack_type, msg, fl[3], fl[2], fl[1], fl[0], L0_id)

            # Update "eg_examid_package_map"
            for L2 in L2_ids:
                q = "INSERT INTO eg_examid_package_map (exam_id, package_id) VALUES($1, $2);"
                await connection.execute(q, L2, pid)


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    '''
    Algorithm to fix the coupon packages.

        1. Delete all the entries in eg_coupongroup_package_map, otherwise due to foreign key references, we wouldn't be able to delete the
           extra 3 packages created there.

        2. For the coupons only different category of packages were created that were kept invisible.
           They were for 1 month in prestigious section.
           They have to be deleted.

            # Firstly we delete the foreign key constraint in "eg_examid_package_map"
            # Secondly we delete the foreign key constraint in "eg_user_id_package_map"
            # Then we delete the actual packages in "eg_exam_packages"

        3. Ones Step 1 & 2, are taken care, we see the package breakdown as below grouped by price:

            price           count
            -----           -----
            699.00          3
            1.00            7
            99.00           16
            199.00          16
            299.00          16
            499.00          16
            149.00          158
            249.00          158
            349.00          158
            549.00          158

        4. Clearly we can add the following tags:
            L1: [149, 249, 349, 549, 699, 1]
            L2: [99, 199, 299, 499]

        5. Now the table "eg_exam_packages" has to be altered to contain 2 columns
            > level_applicable
            > exam_id

        6. Update "eg_exam_packages" entries in column "level_applicable"

        7. Update "eg_exam_packages" entries in column "exam_id"

        8. Update columns "level_applicable", "exam_id" to be NOT NULL

        9. Add new packages for PRESTIGIOUS

        10. Add new packages for NON-PRESTIGIOUS

        11. Empty table "eg_coupongroup_package_map"

        12. Empty table "eg_coupons"

        13. Empty table "eg_coupon_groups"

    '''
    async with pool.acquire() as connection:
        async with connection.transaction():
            ### STEP 1
            q = "TRUNCATE eg_coupongroup_package_map;"
            await connection.execute(q)
            print('> DONE: STEP 1')

            ### STEP 2
            # Firstly we delete the foreign key constraint in "eg_examid_package_map"
            q = '''
                DELETE FROM
                    eg_examid_package_map
                WHERE
                    package_id
                IN (
                    SELECT
                        ID
                    FROM
                        eg_exam_packages
                    WHERE
                        price = 199
                    AND
                        visibility = 0
                    AND
                        pack_name = ANY(array['Engineering All India', 'Civil Services (Prelims)', 'UG Medical Entrance (NEET, AIIMS, JIPMER)'])
                );
            '''
            await connection.execute(q)
            print('> DONE: STEP 2.1')

            # Secondly we delete the foreign key constraint in "eg_user_id_package_map"
            q = '''
                DELETE FROM
                    eg_user_id_package_map
                WHERE
                    package_id
                IN (
                    SELECT
                        ID
                    FROM
                        eg_exam_packages
                    WHERE
                        price = 199
                    AND
                        visibility = 0
                    AND
                        pack_name = ANY(array['Engineering All India', 'Civil Services (Prelims)', 'UG Medical Entrance (NEET, AIIMS, JIPMER)'])
                );
            '''
            await connection.execute(q)
            print('> DONE: STEP 2.2')

            # Then we delete the actual packages in "eg_exam_packages"
            q = '''
                DELETE FROM
                    eg_exam_packages
                WHERE
                    price = 199
                AND
                    visibility = 0
                AND
                    pack_name = ANY(array['Engineering All India', 'Civil Services (Prelims)', 'UG Medical Entrance (NEET, AIIMS, JIPMER)'])
            '''
            await connection.execute(q)
            print('> DONE: STEP 2.3')


            ### STEP 5
            q = '''
                ALTER TABLE eg_exam_packages
                    ADD COLUMN level_applicable NUMERIC(1),
                    ADD COLUMN exam_id INTEGER REFERENCES eg_exams(ID);
            '''
            await connection.execute(q)
            print('> DONE: STEP 5')


            ### STEP 6
            q = "UPDATE eg_exam_packages SET level_applicable=1 WHERE price = ANY(array[149, 249, 349, 549, 699, 1]);"
            await connection.execute(q)
            q = "UPDATE eg_exam_packages SET level_applicable=2 WHERE price = ANY(array[99, 199, 299, 499]);"
            await connection.execute(q)
            print('> DONE: STEP 6')


            ### STEP 7
            # Update "level_applicable" for level 1 packages
            q = "SELECT ID FROM eg_exam_packages WHERE level_applicable=1;"
            packages = await connection.fetch(q)
            for pack in packages:
                q = '''
                    SELECT
                        L1.ID as L1_id, L2.ID AS L2_id
                    FROM
                        eg_examid_package_map AS EPM
                    INNER JOIN
                        eg_exams AS L2
                    ON
                        L2.ID = EPM.exam_id
                    INNER JOIN
                        eg_exams AS L1
                    ON
                        L1.ID = L2.parent_id
                    WHERE
                        EPM.package_id=$1;
                '''
                L2_ids = await connection.fetch(q, pack['id'])
                L1_ids = list(set(L2['l1_id'] for L2 in L2_ids))
                L2_count = await connection.fetchval("SELECT COUNT(1) FROM eg_exams WHERE level=2 AND parent_id=$1;", L1_ids[0])
                if len(L1_ids) == 1 and L2_count == len(L2_ids):
                    q = "UPDATE eg_exam_packages SET exam_id=$1 WHERE ID=$2;"
                    await connection.execute(q, L1_ids[0], pack['id'])
                else:
                    print('ERROR L1 packages: 189')
                    sys.exit()
            print('> DONE: STEP 7.1')

            # Update "level_applicable" for level 2 packages
            q = "SELECT ID FROM eg_exam_packages WHERE level_applicable=2;"
            packages = await connection.fetch(q)
            for pack in packages:
                q = "SELECT exam_id AS L2_id FROM eg_examid_package_map WHERE package_id=$1;"
                L2_ids = await connection.fetch(q, pack['id'])
                if len(L2_ids) == 1:
                    q = "UPDATE eg_exam_packages SET exam_id=$1 WHERE ID=$2;"
                    await connection.execute(q, L2_ids[0]['l2_id'], pack['id'])
                else:
                    print('ERROR L2 packages: 202')
                    sys.exit()
            print('> DONE: STEP 7.2')


            ### STEP 8
            q = '''
                ALTER TABLE eg_exam_packages
                    ALTER COLUMN level_applicable SET NOT NULL,
                    ALTER COLUMN exam_id SET NOT NULL;
                '''
            await connection.execute(q)
            print('> DONE: STEP 8')


            # PRESTIGIOUS : ['Civil Services', 'Engineering Entrance', 'Medical']
            # Visibility of packages created 
            visibility = 0
            pack_type = 2


            ### STEP 9
            # PRESTIGIOUS FLAVOURS: [(0, 30, 398, 199), (0, 365, 1398, 699)]    # (visibility, validity, price, original_price)
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 AND exam_name = ANY(array['Civil Services', 'Engineering Entrance', 'Medical']) ORDER BY popularity;"
            L0s = await connection.fetch(q)
            for idx, L0 in enumerate(L0s):
                await createPackL0(connection, L0['id'], L0['exam_name'], pack_type, [(visibility, 30, 398, 199), (visibility, 365, 1398, 699)])
                print('> DONE: STEP 9.' + str(idx+1))


            ### STEP 10
            # NON-PRESTIGIOUS FLAVOURS: [(0, 30, 99, 198), (0, 365, 499, 998)]    # (visibility, validity, price, original_price)
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0 AND exam_name != ALL(array['Civil Services', 'Engineering Entrance', 'Medical']) ORDER BY popularity;"
            L0s = await connection.fetch(q)
            for idx, L0 in enumerate(L0s):
                await createPackL0(connection, L0['id'], L0['exam_name'], pack_type, [(visibility, 30, 198, 99), (visibility, 365, 998, 499)])
                print('> DONE: STEP 10.' + str(idx+1))


            ### STEP 11
            q = "TRUNCATE eg_coupongroup_package_map;"
            await connection.execute(q)
            print('> DONE: STEP 11')


            ### STEP 12
            # Delete all the entries in eg_user_id_package_map where coupon was used
            q = '''
                DELETE FROM
                    eg_user_id_package_map
                WHERE
                    transaction_id IN (
                        SELECT
                            ID
                        FROM
                            eg_payment_transactions
                        WHERE
                            coupon_id IS NOT NULL
                        );
                '''
            await connection.execute(q)
            print('> DONE: STEP 12.1')

            # Delete all entries in eg_payment_transactions where coupon_id is not NULL
            q = "DELETE FROM eg_payment_transactions WHERE coupon_id IS NOT NULL;"
            await connection.execute(q)
            print('> DONE: STEP 12.2')

            # Delete all rows in eg_coupons. Cannot truncate table as its referenced in a foreign key constraint.
            q = "DELETE FROM eg_coupons;"
            await connection.execute(q)
            print('> DONE: STEP 12.3')


            ### STEP 13
            q = "DELETE FROM eg_coupon_groups;"
            await connection.execute(q)
            print('> DONE: STEP 13')



if __name__ == '__main__':
    if 0:
        loop = asyncio.get_event_loop()
        loop.run_until_complete(main())