'''
This utility has following roles:
    1. Create any new L0 package that was missing
        > Updates "eg_exam_packages"
        > Updates "eg_l2_id_package_map"
        > Updates "eg_examid_package_map_theoretical"
    2. Update "eg_coupongroup_package_map", with the ID of this package
    3. Auto subscribe any WL client to this package, that might have subscribed to the exam,
       but package couldn't be loaded, as it was missing then.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from collections import OrderedDict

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


async def updatePackInfo(connection, eg_hosttable_prefix):
    # Get the active packages
    q = '''
        SELECT EEP.ID AS pack_id, EEP.pack_name, EEP.level_applicable
        FROM eg_%s_exam_package_wl_client AS EEPWL
        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID;
        ''' % eg_hosttable_prefix
    packages = await connection.fetch(q)
    for pack in packages:
        #######################################################################################
        '''
        Query level differentiation:
            • JA is used to refer to L0 / L2 depending on level_applicable 1 / 2 respectively
            • JB is used to refer to L1 / L3 depending on level_applicable 1 / 2 respectively
            • JC is used to refer to L2 / L4 depending on level_applicable 1 / 2 respectively
        '''
        if pack['level_applicable'] == 0:
            # Get the subscribed L2s with their parnet relationship whose name will come in description
            q = '''
                SELECT L0.exam_name as JA, L1.exam_name AS JB, L2.exam_name AS JC, L2.ID AS count_param
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_%s_exam_subscription AS ES ON ES.ID = L2.ID
                WHERE L2.ID IN (
                    SELECT _L3.exam_id
                    FROM eg_l3_id_package_map AS LIPM
                    INNER JOIN eg_sections AS _L3 ON _L3.ID = LIPM.l3_id
                    WHERE LIPM.package_id = $1
                )
                ORDER BY L1.popularity, L1.exam_name, L2.popularity;
                ''' % eg_hosttable_prefix
        elif pack['level_applicable'] == 2:
            # Get the subscribed L4s with their parnet relationship whose name will come in description
            q = '''
                SELECT L2.exam_name AS JA, L3.section_name AS JB, L4.section_name AS JC, L2.ID AS count_param
                FROM eg_exams AS L2
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                WHERE L4.ID IN (
                    SELECT _L4.ID
                    FROM eg_l3_id_package_map AS LIPM
                    INNER JOIN eg_sections AS _L3 ON _L3.ID = LIPM.l3_id
                    INNER JOIN eg_sections AS _L4 ON _L4.parent_id = _L3.ID
                    WHERE LIPM.package_id = $1
                )
                ORDER BY L3.popularity, L4.popularity;
                ''' % eg_hosttable_prefix
        elif pack['level_applicable'] == 3:
            # Get the subscribed L5s with their parnet relationship whose name will come in description
            q = '''
                SELECT L3.section_name AS JA, L4.section_name AS JB, L5.test_name AS JC, L3.id AS count_param
                FROM eg_sections AS L3
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                INNER JOIN eg_test_meta AS ETM ON L5.ID = ETM.ID
                WHERE L4.ID IN (
                    SELECT _L4.ID
                    FROM eg_l3_id_package_map AS LIPM
                    INNER JOIN eg_sections AS _L3 ON _L3.ID = LIPM.l3_id
                    INNER JOIN eg_sections AS _L4 ON _L4.parent_id = _L3.ID
                    WHERE LIPM.package_id = $1
                )
                ORDER BY L3.popularity, L4.popularity, ETM.popularity;
                ''' % eg_hosttable_prefix
        else:
            continue
        #######################################################################################
        # Aggregate and form insights
        candidates = await connection.fetch(q, pack['pack_id'])
        q = '''
            SELECT COUNT(1)
            FROM eg_tests AS ET
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
            WHERE section_id IN (
                SELECT ES.ID
                FROM eg_sections AS ES
                INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                WHERE ES.%s=ANY($1::int[]) AND ES.level=4
            )
            AND ETM.visible=true;
            ''' % (eg_hosttable_prefix, 'exam_id' if pack['level_applicable'] in [0, 2] else 'parent_id')
        test_count = await connection.fetchval(q, set([_['count_param'] for _ in candidates]))
        pack_name = pack['pack_name']
        description = "Buy the best online tests available for %s in the lowest price.%s"
        breakdown = "<br>This will cover all the exams listed below:<br><ul>%s</ul>"
        JA_groups = OrderedDict()
        for cand in candidates:
            JA, JB, JC = cand['ja'], cand['jb'], cand['jc']
            if JA not in JA_groups:
                JA_groups[JA] = OrderedDict()
            if JB not in JA_groups[JA]:
                JA_groups[JA][JB] = []
            JA_groups[JA][JB].append('<li>%s</li>' % JC)
        #######################################################################################
        # Generate HTML
        breakdown_candidates = ""
        for JA_name, JB_groups in JA_groups.items():
            temp = ""
            for JB_name, JCs in JB_groups.items():
                if len(JCs) == 1:
                    # With 1 child, mostlt L2 and L1 name is same. So need to create extra list
                    temp += "<li>%s</li>" % JB_name
                else:
                    temp += "<li>%s<ul>%s</ul></li>" % (JB_name, ''.join(JCs))
            breakdown_candidates += "<li>%s<ul>%s</ul></li>" % (JA_name, temp)
        breakdown = breakdown % breakdown_candidates
        description = description % (pack_name, breakdown)
        #######################################################################################
        # Update database
        q = "UPDATE eg_%s_exam_package_wl_client SET pack_descr=$1, l5_test_count=$2 WHERE ID=$3;" % eg_hosttable_prefix
        await connection.execute(q, description, test_count, pack['pack_id'])



async def autoSubscribeClients(connection, client_id):
    '''
    This is derived from "wl_admin.py" from function "chain_subscribe()"
    '''
    print('\nAUTO SUBSCRIBING CLIENTS')
    # Below code is picked from the code of wl_admin.py, to maintain consistency in the process
    if client_id is None:
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
    else:
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients WHERE ID=$1 ORDER BY ID;", client_id)

    for wlc in wl_clients:
        eg_hosttable_prefix = wlc['id']
        # Create a map of exam, section ids (L0, L2, L3) and the various packages they are covered in (one to many)
        examid_package_map_theoretical_reformed, sectionid_package_map_theoretical_reformed = dict(), dict()
        for row in await connection.fetch("SELECT * FROM eg_examid_package_map_theoretical;"):
            if row['exam_id']:
                if row['exam_id'] not in examid_package_map_theoretical_reformed:
                    examid_package_map_theoretical_reformed[row['exam_id']] = []
                examid_package_map_theoretical_reformed[row['exam_id']].append(row['package_id'])
            elif row['section_id']:
                if row['section_id'] not in sectionid_package_map_theoretical_reformed:
                    sectionid_package_map_theoretical_reformed[row['section_id']] = []
                sectionid_package_map_theoretical_reformed[row['section_id']].append(row['package_id'])
            else:
                print('@@ ERROR: IMPOSSIBLE EVENT HAS OCCURED. WORLD WILL GET DESTROYED NOW @@')

        # Get all the exam, section ids subscribed by the WL client
        q = "SELECT ID FROM eg_%s_exam_subscription;" % eg_hosttable_prefix
        sub_exams = [_['id'] for _ in await connection.fetch(q)]
        q = "SELECT ID FROM eg_%s_section_subscription;" % eg_hosttable_prefix
        sub_sections = [_['id'] for _ in await connection.fetch(q)]

        # Accumulate packages which cover these exam, section IDs
        packages_required_for_sub_exams, packages_required_for_sub_sections = [], []
        for examid in sub_exams:
            # Using a check below, because there can be situations when an exam exists, and its corresponding package doesn't exist now (this can be intentional in some cases)
            pack_id = examid_package_map_theoretical_reformed.get(examid)
            if pack_id:
                packages_required_for_sub_exams.extend(pack_id)
        for sectionid in sub_sections:
            # Using a check below, because there can be situations when an exam exists, and its corresponding package doesn't exist now (this can be intentional in some cases)
            pack_id = sectionid_package_map_theoretical_reformed.get(sectionid)
            if pack_id:
                packages_required_for_sub_sections.extend(pack_id)

        # Using set conversion to prevent duplicates, as 1 pack can cover multiple exams
        packages_required_joint = set(packages_required_for_sub_exams + packages_required_for_sub_sections)

        # Insert references into WL clients table from above chosen packages if, they don't exist already
        q = '''
            INSERT INTO eg_%s_exam_package_wl_client(ID, pack_descr, pack_orig_price, pack_curr_price, l5_test_count)
                SELECT ID, '__', orig_price, price, 0
                FROM eg_exam_packages
                WHERE level_applicable = ANY(array[0, 2, 3])
                AND ID NOT IN (
                    SELECT ID
                    FROM eg_%s_exam_package_wl_client
                ) AND ID = ANY($1::int[])
            RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
        res = await connection.fetch(q, packages_required_joint)
        if res:
            print('>> Package added for client:', wlc['domain'])
            await updatePackInfo(connection, eg_hosttable_prefix)
            for r in res:
                print('   |', r)


async def genPackByFlavours(connection, flavours, level_applicable, L3_ids, PACKAGE_NAME, PACKAGE_TYPE):
    packages_created = []
    description = '-'
    for fl in flavours:
        # SUBTASK A: Update "eg_exam_packages"
        q = '''
            INSERT INTO
                eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable, bundle_id)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, 0)
            RETURNING
                ID;
            '''
        pid = await connection.fetchval(q, PACKAGE_NAME, PACKAGE_TYPE, description, fl[3], fl[2], fl[1], fl[0], level_applicable)
        print('>> Added package in eg_exam_packages: %s (%s days) | PID: %s' % (PACKAGE_NAME, fl[1], pid))
        packages_created.append(pid)
        # SUBTASK B: Update "eg_l3_id_package_map"
        for L3 in L3_ids:
            q = "INSERT INTO eg_l3_id_package_map(l3_id, package_id) VALUES($1, $2);"
            print('   | Updating eg_l3_id_package_map: L3_id', L3)
            await connection.execute(q, L3, pid)
    return packages_created


async def createPackL0(connection, PACKAGE_NAME, L0_IDS, PACKAGE_TYPE, flavours):
    # Get a package name if not provided
    if not PACKAGE_NAME:
        # Explicitly checking for ID and Level, as they are passed by user, and error-prone
        q = "SELECT exam_name FROM eg_exams WHERE level=0 AND ID=$1;"
        PACKAGE_NAME = await connection.fetchval(q, L0_IDS[0])

    print('\nADDING PACKAGE: %s --> %s' % (PACKAGE_NAME, PACKAGE_TYPE))

    # Normalize to lower level L3 ids
    L3_IDS = []
    q = '''
        SELECT ID FROM eg_sections WHERE exam_id IN (
          SELECT ID FROM eg_exams WHERE parent_id IN (
                SELECT ID FROM eg_exams WHERE parent_id = ANY($1::int[]) AND level=1
            ) AND level=2
        ) AND level=3;
        '''
    L3_IDS = [_['id'] for _ in await connection.fetch(q, L0_IDS)]
    packages_created = await genPackByFlavours(connection, flavours, 0, L3_IDS, PACKAGE_NAME, PACKAGE_TYPE)

    # Update "eg_examid_package_map_theoretical"
    # This will really help in future to ensure the L3_IDS are correctly mapped to their parents
    print('\n UPDATING eg_examid_package_map_theoretical')
    for pid in packages_created:
        print('>> Updating for package: %s (%s)' % (PACKAGE_NAME, pid))
        for l0_id in L0_IDS:
            q = "INSERT INTO eg_examid_package_map_theoretical(exam_id, package_id) VALUES($1, $2);"
            print('   | Updating for L0:', l0_id)
            await connection.execute(q, l0_id, pid)
    return packages_created


async def createPackL2(connection, PACKAGE_NAME, L2_IDS, PACKAGE_TYPE, flavours):
    # Get a package name if not provided
    if not PACKAGE_NAME:
        # Explicitly checking for ID and Level, as they are passed by user, and error-prone
        q = "SELECT exam_name FROM eg_exams WHERE level=2 AND ID=$1;"
        PACKAGE_NAME = await connection.fetchval(q, L2_IDS[0])

    # Normalize to lower level L3 ids
    q = "SELECT ID FROM eg_sections WHERE exam_id = ANY($1::int[]) AND level=3;"
    L3_ids = [_['id'] for _ in await connection.fetch(q, L2_IDS)]

    print('\nADDING PACKAGE: %s --> %s' % (PACKAGE_NAME, PACKAGE_TYPE))
    packages_created = await genPackByFlavours(connection, flavours, 2, L3_ids, PACKAGE_NAME, PACKAGE_TYPE)

    # Update "eg_examid_package_map_theoretical"
    # This will really help in future to ensure the L3_IDS are correctly mapped to their parents
    print('\nUPDATING eg_examid_package_map_theoretical')
    for pid in packages_created:
        print('>> Updating for package: %s (%s)' % (PACKAGE_NAME, pid))
        for l2_id in L2_IDS:
            q = "INSERT INTO eg_examid_package_map_theoretical(exam_id, package_id) VALUES($1, $2);"
            print('   | Updating for L2:', l2_id)
            await connection.execute(q, l2_id, pid)
    return packages_created


async def createPackL3(connection, PACKAGE_NAME, L3_IDS, PACKAGE_TYPE, flavours):
    # Get a package name if not provided
    if not PACKAGE_NAME:
        # Explicitly checking for ID and Level, as they are passed by user, and error-prone
        q = "SELECT section_name FROM eg_sections WHERE level=3 AND ID=$1;"
        PACKAGE_NAME = await connection.fetchval(q, L3_IDS[0])

    print('\nADDING PACKAGE: %s --> %s' % (PACKAGE_NAME, PACKAGE_TYPE))
    packages_created = await genPackByFlavours(connection, flavours, 3, L3_IDS, PACKAGE_NAME, PACKAGE_TYPE)

    # Update "eg_examid_package_map_theoretical"
    # This will really help in future to ensure the L3_IDS are correctly mapped to their parents
    print('\nUPDATING eg_examid_package_map_theoretical')
    for pid in packages_created:
        print('>> Updating for package: %s (%s)' % (PACKAGE_NAME, pid))
        for l3_id in L3_IDS:
            q = "INSERT INTO eg_examid_package_map_theoretical(section_id, package_id) VALUES($1, $2);"
            print('   | Updating for L3:', l3_id)
            await connection.execute(q, l3_id, pid)
    return packages_created


EXISTING_PACKAGE_TYPE = ['PT_1', 'PT_2', 'PT_3', 'PT_4', 'PT_5', 'PT_6']

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    ################################################################################
    PACKAGE_TYPE = EXISTING_PACKAGE_TYPE[0]
    visibility = 9                                                  # Package visibility
    COUPON_GRP_CODES_TO_UPDATE = ['1008']                           # "1008" is by default added as it covers all the packages
    flavours = [(visibility, 90, 798, 399)]                         # [visibility, validity, original_price, current_price]
    ################################################################################
    PACKAGE_NAME = None                                             # When left None, the 1st exam_id name will be taken
    exam_ids = []
    ################################################################################
    client_id = None                                                # Client id for which the package will be auto-updated. When left None, its updated for all

    total_packs_created = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            # TASK 1: Generate Package
            packages_created = await createPackL0(connection, PACKAGE_NAME, exam_ids, PACKAGE_TYPE, flavours)
            total_packs_created.extend(packages_created)

            # TASK 2: Update eg_coupongroup_package_map, with the ID of these packages on the coupon groups choosen
            q = "SELECT ID, group_name FROM eg_coupon_groups WHERE group_code = ANY($1::text[]);"
            coupon_group_ids =  await connection.fetch(q, COUPON_GRP_CODES_TO_UPDATE)
            for cgi in coupon_group_ids:
                ins_sequence = [[cgi['id'], pack_id] for pack_id in packages_created]
                q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                await connection.executemany(q, ins_sequence)
                print('Updated coupon package map for coupon group:', cgi['group_name'])

            # TASK 3: Auto add to exam_package_wl_client for any client that might have subscibed to the L0 for which package was added
            await autoSubscribeClients(connection, client_id)

    print('Packages created:', total_packs_created)


async def deletepackage():
    pack_id = [1168, 1167, 1166, 1165]
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID=ANY($1::int[])" % wlc['id']
                await connection.execute(q, pack_id)
            q = "DELETE FROM eg_examid_package_map_theoretical WHERE package_id=ANY($1::int[])"
            await connection.execute(q, pack_id)
            q = "DELETE FROM eg_l3_id_package_map WHERE package_id=ANY($1::int[])"
            await connection.execute(q, pack_id)
            q = "DELETE FROM eg_exam_packages WHERE id=ANY($1::int[])"
            await connection.execute(q, pack_id)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(deletepackage())