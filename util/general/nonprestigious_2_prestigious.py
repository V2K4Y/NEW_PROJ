'''
Below L0 ids will be moved to Prestigious:

541     IT Placement Papers
519     Management
522     Designing
535     Graduate Engineering

Note: "Designing" was never part of Mega Package, hence no mapping had to be removed from coupon groups for it.

Algorithm:
    1. Get the packages that are associated to above L0 exams
        @@ SELECT DISTINCT(package_id) package_id FROM eg_examid_package_map_theoretical WHERE exam_id IN (541, 519, 522, 535);
        >> [949, 998, 954, 982, 1018, 992, 1500, 971, 1501, 981, 1513, 979, 950, 994, 1164, 972, 993, 1512, 953, 978]

    2. Get all the coupon-groups that cover these packages, but keep only the non-prestigious one:
        @@  SELECT DISTINCT(CG.ID) cg_id, CG.group_name, CG.level_applicable, CG.validity
            FROM eg_coupon_groups AS CG
            INNER JOIN eg_coupongroup_package_map AS CPM ON CPM.coupongroup_id = CG.ID
            WHERE CPM.package_id IN (
                SELECT DISTINCT(package_id) package_id
                FROM eg_examid_package_map_theoretical
                WHERE exam_id IN (541, 519, 522, 535)
            ) ORDER BY cg_id;
        >>
         cg_id |                          group_name                          | level_applicable | validity
        -------+--------------------------------------------------------------+------------------+----------
            11 | Non-Prestigious                                              |                0 |       30
            12 | Non-Prestigious                                              |                0 |      365
            15 | Testing Category Non-Prestigious                             |                0 |       30
            16 | Testing Category Non-Prestigious                             |                0 |      365
            35 | Online Campaign, All Non-Prestigious Exams                   |                0 |       30
            38 | Testing Category: Online Campaign, All Non-Prestigious Exams |                0 |       30
            43 | Mega Package Non-Prestigious                                 |                0 |      365
            45 | Non-Prestigious                                              |                0 |       90
            49 | Mega Package Non-Prestigious                                 |                0 |       30
            50 | Mega Package Non-Prestigious                                 |                0 |       90
           150 | Mega Package Non-Prestigious                                 |                0 |      180

    3. Get all the prestigious coupon groups below:
         cg_id |                       group_name                        | level_applicable | validity
        -------+---------------------------------------------------------+------------------+----------
             9 | Prestigious                                             |                0 |       30
            10 | Prestigious                                             |                0 |      365
            13 | Testing Category Prestigious                            |                0 |       30
            14 | Testing Category Prestigious                            |                0 |      365
            34 | Online Campaign, All Prestigious Exams                  |                0 |       30
            37 | Testing Category Online Campaign, All Prestigious Exams |                0 |       30
            51 | Prestigious                                             |                0 |       90

    4. Delete the "package_id" entries in "eg_coupongroup_package_map" for "coupongroup_id" that cannot be mapped
       into prestigious coupon groups

    5. Map the below ids from 2 to 3:
        UPDATE eg_coupongroup_package_map
        SET coupongroup_id = B.new_cg_id
        FROM (values
            (11, 9),
            (12, 10),
            (15, 13),
            (16, 14),
            (35, 34),
            (38, 37),
            (45, 51)
        ) AS B(old_cg_id, new_cg_id)
        WHERE coupongroup_id = B.old_cg_id
        AND package_id IN (
            SELECT DISTINCT(package_id) package_id
            FROM eg_examid_package_map_theoretical
            WHERE exam_id IN (541, 519, 522, 535)
        )

    6. Delete these package ids from certain "eg_coupongroup_package_map" as they don't have any prestigious counterpart for new mapping.
       As we will be later alloting them with separate packages.
        @@ DELETE FROM eg_coupongroup_package_map WHERE coupongroup_id IN (43, 49, 50, 150) AND package_id IN (949, 998, 954, 982, 1018, 992, 1500, 971, 1501, 981, 1513, 979, 950, 994, 1164, 972, 993, 1512, 953, 978);

    7. Remove these non-prestigipus exams present in mappings of Mega Package lying in table "eg_examid_package_map_theoretical"

    8. Allot all the students who bought mega-package with same validity of packages of all the 4 exams
       having same day of transaction as that of "Mega Package". This is necessary because the sudents wh might have bought Meg Package
       for only the 4 exams (which we are moved from Non-Prestigious to Prestigious) will loose their access.

    9. Update the pricing of packages to match that of Prestigious
'''


from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
from uuid import uuid4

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


async def main(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Update mapping having prestigious counterpart
            q = '''
                UPDATE eg_coupongroup_package_map
                SET coupongroup_id = B.new_cg_id
                FROM (values
                    (11, 9),
                    (12, 10),
                    (15, 13),
                    (16, 14),
                    (35, 34),
                    (38, 37),
                    (45, 51)
                ) AS B(old_cg_id, new_cg_id)
                WHERE coupongroup_id = B.old_cg_id
                AND package_id IN (
                    SELECT DISTINCT(package_id) package_id
                    FROM eg_examid_package_map_theoretical
                    WHERE exam_id IN (541, 519, 522, 535)
                );
                '''
            if db_commit:
                await connection.execute(q)

            # Delete from coupongroup mapping having no prestigious counterpart like the ones for Mega Package
            q = "DELETE FROM eg_coupongroup_package_map WHERE coupongroup_id IN (43, 49, 50, 150) AND package_id IN (949, 998, 954, 982, 1018, 992, 1500, 971, 1501, 981, 1513, 979, 950, 994, 1164, 972, 993, 1512, 953, 978);"
            if db_commit:
                await connection.execute(q)

            mega_package_variants = [981, 982, 1018]

            # Delete mappings from "eg_examid_package_map_theoretical"
            q = '''
                DELETE FROM eg_examid_package_map_theoretical
                WHERE package_id = ANY($1::int[]) AND exam_id IN (541, 519, 522, 535);
                '''
            await connection.execute(q, mega_package_variants)

            # Allot all students having currently active mega_package with same validity package of all the 4 moved exams
            non_prestigious_variants = {
                30: [978, 949, 953, 971],
                90: [998, 992, 994, 993],
                180: [954, 979, 950, 972],
                365: [954, 979, 950, 972]
            }
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

            for wlc in wl_clients:
                q = '''
                    SELECT PT.user_id, PT.date_created, EP.validity AS pack_validity, U.xda_device_id, U.android_app_package_version_id
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.ID = UIPM.transaction_id
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                    INNER JOIN eg_%s_users AS U ON U.ID = PT.user_id
                    WHERE UIPM.package_id = ANY($1::int[])
                    ORDER BY PT.user_id;
                    ''' % (wlc['id'], wlc['id'], wlc['id'])
                active_mega_users = await connection.fetch(q, mega_package_variants)

                if active_mega_users:
                    print('>> Updating for client:', wlc['domain'])
                    for amu in active_mega_users:
                        user_id, date_created, pack_validity, xda_device_id, android_app_package_version_id = amu['user_id'], amu['date_created'], amu['pack_validity'], amu['xda_device_id'], amu['android_app_package_version_id']
                        print('  | Updating for user_id:', user_id)
                        print('  | Mega pack_validity:', pack_validity)
                        for pack_id in non_prestigious_variants[pack_validity]:
                            txn_id = 'EG_PRIV_%s' % (uuid4().hex[:6])
                            q = "INSERT INTO eg_%s_payment_transactions (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, date_created, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ID;" % wlc['id']
                            if db_commit:
                                transaction_id = await connection.fetchval(q, user_id, pack_id, None, txn_id, txn_id, '-', 0, date_created, xda_device_id, android_app_package_version_id)
                            q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % wlc['id']
                            if db_commit:
                                await connection.execute(q, user_id, pack_id, transaction_id)
                            print('      alloted new pack_id:', pack_id)

            # Update the pricing of all the packages covered by them
            q = '''
                SELECT L0.exam_name, EP.pack_name, EP.ID AS pack_id, EP.validity, EP.orig_price, EP.price
                FROM eg_exam_packages AS EP
                INNER JOIN (
                    SELECT EPMT.package_id
                    FROM eg_examid_package_map_theoretical AS EPMT
                    INNER JOIN eg_exams AS L0 ON L0.ID = EPMT.exam_id
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = EPMT.package_id
                    WHERE L0.ID IN (541, 519, 522, 535)
                    GROUP BY EPMT.package_id HAVING COUNT(EPMT.package_id) = 1 
                ) AS FILT ON FILT.package_id = EP.ID
                INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = EP.ID
                INNER JOIN eg_exams AS L0 ON L0.ID = EPMT.exam_id
                ORDER BY L0.exam_name, EP.validity;
                '''
            l0_packages = await connection.fetch(q)
            print('\n>> Package ids that need update:')
            for l0_pack in l0_packages:
                print('\t', l0_pack)

            pack_new_prices = {
                30: [199, 398],
                90: [399, 798],
                180: [599, 1198],
                365: [699, 1398]
            }

            for l0_pack in l0_packages:
                # Update global price
                price, orig_price = pack_new_prices[l0_pack['validity']]
                q = "UPDATE eg_exam_packages SET price=$1, orig_price=$2 WHERE ID=$3;"
                if db_commit:
                    await connection.execute(q, price, orig_price, l0_pack['pack_id'])

                # Update local client prices
                for wlc in wl_clients:
                    q = "UPDATE eg_%s_exam_package_wl_client SET pack_curr_price=$1, pack_orig_price=$2 WHERE ID=$3;" % wlc['id']
                    if db_commit:
                        await connection.execute(q, price, orig_price, l0_pack['pack_id'])


async def packageAutoAllotFromLastUpdate(db_commit):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    '''
    The idea of below algorithm is to auto-allot packages based on below coindition decided by below 3 variables:

        1. original_bought_packages
            Only those users will be considered who have bought these packages

        2. last_auto_allot
            Only those users will be considered who have bought "original_bought_packages" after this date.
            This date is obtained by carrying the check "EG_PRIV_%" on the payment transactions for given "original_bought_packages".
            This check is used to get the last run date of this utility, so that we can skip users who have already been allotted

        3. allow_only_for_these_apps
            Only those users will be allotted who have bought packages from the mentioned app names only
    '''
    original_bought_packages = [981, 982, 1018]
    extra_packages_to_allot = {
        30: [2157],
        90: [2158],
        180: [2159],
        365: [2159]
    }

    allow_only_for_these_apps = ['com.edugorilla.otherjaiib']           # When kept None, purchase device check will be skipped

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get wl_clients
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

            # Get app id for 
            if allow_only_for_these_apps:
                q = '''
                    SELECT APV.ID
                    FROM eg_android_app_packages AS AAP
                    INNER JOIN eg_android_app_package_versions AS APV ON APV.app_package_id = AAP.ID
                    WHERE AAP.package_name = ANY($1::text[]);
                    '''
                allowed_app_ids = list(map(lambda x: x['id'], await connection.fetch(q, allow_only_for_these_apps)))
            else:
                allowed_app_ids = None

            for wlc in wl_clients:
                # Find last date of users who had bought "original_bought_packages" and were auto-allotted "EG_PRIV_%" package
                q = '''
                    SELECT PT.user_id
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_%s_user_id_package_map AS UIPM ON UIPM.transaction_id = PT.ID
                    WHERE PT.package_id = ANY($1::int[]);
                    ''' % (wlc['id'], wlc['id'])
                users_ids_who_bought_original_packages = [_['user_id'] for _ in await connection.fetch(q, original_bought_packages)]

                q = '''
                    SELECT date_created
                    FROM eg_{0}_payment_transactions
                    WHERE txnid LIKE 'EG_PRIV_%' AND user_id = ANY($1::int[])
                    ORDER BY date_created DESC;
                    '''.format(wlc['id'])
                last_auto_allot_date = await connection.fetchval(q, users_ids_who_bought_original_packages)

                extra_q_condition, query_args = ['UIPM.package_id = ANY($1::int[])'], [original_bought_packages]
                if allowed_app_ids:
                    query_args.append(allowed_app_ids)
                    extra_q_condition.append("PT.android_app_package_version_id = ANY($%s)" % len(query_args))
                if last_auto_allot_date:
                    query_args.append(last_auto_allot_date)
                    extra_q_condition.append("PT.date_created > $%s" % len(query_args))

                q = '''
                    SELECT PT.user_id, PT.date_created, EP.validity AS pack_validity, PT.xda_device_id, PT.android_app_package_version_id, U.user_email
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.ID = UIPM.transaction_id
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = PT.package_id
                    INNER JOIN eg_%s_users AS U ON U.ID = PT.user_id
                    WHERE %s
                    ORDER BY PT.user_id;
                    ''' % (wlc['id'], wlc['id'], wlc['id'], ' AND '.join(extra_q_condition))
                active_package_users = await connection.fetch(q, *query_args)

                if active_package_users:
                    print('>> Updating for client:', wlc['domain'])
                    for apu in active_package_users:
                        user_id, date_created, pack_validity, xda_device_id, android_app_package_version_id = apu['user_id'], apu['date_created'], apu['pack_validity'], apu['xda_device_id'], apu['android_app_package_version_id']
                        print('  | Updating for user_id: %s (%s)' % (user_id, apu['user_email']))
                        print('  | Mega pack_validity:', pack_validity)
                        for pack_id in extra_packages_to_allot[pack_validity]:
                            txn_id = 'EG_PRIV_%s' % (uuid4().hex[:6])
                            q = "INSERT INTO eg_%s_payment_transactions (user_id, package_id, coupon_id, txnid, gateway_txnid, gateway_type, amount, date_created, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ID;" % wlc['id']
                            if db_commit:
                                transaction_id = await connection.fetchval(q, user_id, pack_id, None, txn_id, txn_id, '-', 0, date_created, xda_device_id, android_app_package_version_id)
                            q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % wlc['id']
                            if db_commit:
                                await connection.execute(q, user_id, pack_id, transaction_id)
                            print('      alloted new pack_id:', pack_id)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main(db_commit=False))
    else:
        loop.run_until_complete(packageAutoAllotFromLastUpdate(db_commit=False))