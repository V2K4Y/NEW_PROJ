'''
This utility has following roles:
    1. Create any new L0 package that was missing
        > Updates "eg_exam_packages"
        > Updates "eg_examid_package_map"
        > Updates "eg_examid_package_map_theoretical"
    2. Update "eg_coupongroup_package_map", with the ID of this package
    3. Auto subscribe any WL client to this package, that might have subscribed to the exam,
       but package couldn't be loaded, as it was missing then.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def createPackL0(connection, PACKAGE_NAME, L0_IDS, PACKAGE_TYPE, flavours):
    packages_created = []
    msg = "Buy the best online tests available for %s in the lowest price.<br>This will cover all the exams listed below:<br><ul>%s</ul>"
    L2_ids = []

    async with connection.transaction():
        q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id = ANY($1::int[]) AND level=1 ORDER BY popularity;"
        L1s = await connection.fetch(q, L0_IDS)
        xx_1 = ""
        for L1 in L1s:
            q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2 ORDER BY popularity;"
            L2_names = await connection.fetch(q, L1['id'])
            xx_2 = ""
            for L2_name in L2_names:
                xx_2 += "<li>%s</li>" % L2_name['exam_name']
                L2_ids.append(L2_name['id'])
            xx_1 += "<li><u>%s</u><ul>%s</ul></li>" % (L1['exam_name'], xx_2)
        msg = msg % (PACKAGE_NAME, xx_1)

    async with connection.transaction():
        for fl in flavours:
            # Update "eg_exam_packages"
            q = '''
                INSERT INTO
                    eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable)
                VALUES
                    ($1, $2, $3, $4, $5, $6, $7, 0)
                RETURNING
                    ID;
                '''
            pid = await connection.fetchval(q, PACKAGE_NAME, PACKAGE_TYPE, msg, fl[3], fl[2], fl[1], fl[0])
            packages_created.append(pid)

            # Update "eg_examid_package_map"
            for L2 in L2_ids:
                q = "INSERT INTO eg_examid_package_map(exam_id, package_id) VALUES($1, $2);"
                await connection.execute(q, L2, pid)
            print('Added Package:', PACKAGE_NAME, fl)

            # Update "eg_examid_package_map_theoretical"
            # This will really help in future to ensure the L2_ids are correctly mapped to their parents
            for l0_id in L0_IDS:
                q = "INSERT INTO eg_examid_package_map_theoretical(exam_id, package_id) VALUES($1, $2);"
                await connection.execute(q, l0_id, pid)

    return packages_created


async def main(PACKAGE_NAME, PACKAGE_TYPE, L0_IDS, COUPON_GRP_CODES_TO_UPDATE):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    visibility = 9      # Package visibility

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Get a package name if not provided
            if not PACKAGE_NAME:
                q = "SELECT exam_name FROM eg_exams WHERE level=0 AND ID=$1;"
                PACKAGE_NAME = await connection.fetchval(q, L0_IDS[0])

            # TASK 1: Generate Package
            packages_created = await createPackL0(connection, PACKAGE_NAME, L0_IDS, PACKAGE_TYPE, [(visibility, 30, 198, 99), (visibility, 365, 998, 499)])

            # TASK 2: Update eg_coupongroup_package_map, with the ID of these packages on the coupon groups choosen
            q = "SELECT ID, group_name FROM eg_coupon_groups WHERE group_code = ANY($1::text[]);"
            coupon_group_ids =  await connection.fetch(q, COUPON_GRP_CODES_TO_UPDATE)
            for cgi in coupon_group_ids:
                ins_sequence = [[cgi['id'], pack_id] for pack_id in packages_created]
                q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                await connection.executemany(q, ins_sequence)
                print('Updated coupon package map for coupon group:', cgi['group_name'])

            # TASK 3: Auto add to exam_package_wl_client for any client that might have subscibed to the L0 for which package was added
            # Below code is picked from the code of wl_admin.py, to maintain consistency in the process
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

            # Create a map of L0 ids and the various packages they are covered in (one to many)
            for wlc in wl_clients:
                eg_hosttable_prefix = wlc['id']
                eg_examid_package_map_theoretical_reformed = dict()
                for row in await connection.fetch("SELECT * FROM eg_examid_package_map_theoretical;"):
                    if row['exam_id'] not in eg_examid_package_map_theoretical_reformed:
                        eg_examid_package_map_theoretical_reformed[row['exam_id']] = []
                    eg_examid_package_map_theoretical_reformed[row['exam_id']].append(row['package_id'])

                # Get all the exam ids subscribed by the WL client
                q = "SELECT ID FROM eg_%s_exam_subscription;" % eg_hosttable_prefix
                sub_exams = [_['id'] for _ in await connection.fetch(q)]
                # Accumulate packages which cover these exam IDs
                packages_required_for_sub_exams = []
                for examid in sub_exams:
                    # Using a check below, because there can be situations when an exam exists, and its corresponding package doesn't exist now (this can be intentional in some cases)
                    pack_id = eg_examid_package_map_theoretical_reformed.get(examid)
                    if pack_id:
                        packages_required_for_sub_exams.extend(pack_id)
                # Using set conversion to prevent duplicates, as 1 pack can cover multiple exams
                packages_required_for_sub_L0s = list(set(packages_required_for_sub_exams))
                # Insert references into WL clients table from above chosen packages if, they don't exist already
                q = '''
                    INSERT INTO eg_%s_exam_package_wl_client(ID, l0_description, l0_orig_price, l0_curr_price, l0_test_count)
                        SELECT ID, '__', orig_price, price, 0
                        FROM eg_exam_packages
                        WHERE level_applicable=0
                        AND ID NOT IN (
                            SELECT ID
                            FROM eg_%s_exam_package_wl_client
                        )
                        AND ID = ANY($1::int[])
                    RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
                res = await connection.fetch(q, packages_required_for_sub_L0s)
                print('Package added for client:', wlc['domain'], res)


EXISTING_PACKAGE_TYPE = ['PT_1', 'PT_2', 'PT_3']
if __name__ == '__main__':

    ########################################################################################
    PACKAGE_NAME = "Mega Package (Sl, GE, LAC)"         # When left None, the 1st L0_IDs name will be taken
    PACKAGE_TYPE = EXISTING_PACKAGE_TYPE[2]
    # "Computer & Information Technology", "School Level", "Graduate Engineering", "Law, Arts, Commerce"
    L0_IDS = [524, 529, 535, 530]
    COUPON_GRP_CODES_TO_UPDATE = []
    ########################################################################################

    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(PACKAGE_NAME, PACKAGE_TYPE, L0_IDS, COUPON_GRP_CODES_TO_UPDATE))