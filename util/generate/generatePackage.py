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


async def updateL0WLPackInfo(connection, eg_hosttable_prefix):
    '''
    This is derived from "settings.py" from function "updateL0WLPackInfo()"
    '''
    # Get the active packages (as of now these are guaranteed to be L0 only)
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
                SELECT L0.exam_name as JA, L1.exam_name AS JB, L2.exam_name AS JC, EPM.l2_id
                FROM eg_l2_id_package_map AS EPM
                INNER JOIN eg_exams AS L2 ON L2.ID = EPM.l2_id
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                INNER JOIN eg_%s_exam_subscription AS ES ON ES.ID = EPM.l2_id
                WHERE EPM.package_id=$1 ORDER BY L1.popularity, L1.exam_name, L2.popularity;
                ''' % eg_hosttable_prefix
        elif pack['level_applicable'] == 2:
            # Get the subscribed L4s with their parnet relationship whose name will come in description
            q = '''
                SELECT L2.exam_name AS JA, L3.section_name AS JB, L4.section_name AS JC, EPM.l2_id
                FROM eg_l2_id_package_map AS EPM
                INNER JOIN eg_exams AS L2 ON L2.ID = EPM.l2_id
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                WHERE EPM.package_id=$1 ORDER BY L3.popularity, L4.popularity;
                ''' % eg_hosttable_prefix
        #######################################################################################
        # Aggregate and form insights
        candidates = await connection.fetch(q, pack['pack_id'])
        q = '''
            SELECT COUNT(1)
            FROM eg_tests
            WHERE section_id IN (
                SELECT ES.ID
                FROM eg_sections AS ES
                INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID = ES.ID
                WHERE ES.exam_id=ANY($1::int[]) AND ES.level=4
            );
            ''' % eg_hosttable_prefix
        test_count = await connection.fetchval(q, set([_['l2_id'] for _ in candidates]))
        pack_name = pack['pack_name']
        description = "Buy the best online tests available for %s in the lowest price.%s"
        breakdown = "<br>This will cover all the exams listed below:<br><ul>%s</ul>"
        JA_groups = dict()
        for cand in candidates:
            JA, JB, JC = cand['ja'], cand['jb'], cand['jc']
            if JA not in JA_groups:
                JA_groups[JA] = dict()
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
        q = "UPDATE eg_%s_exam_package_wl_client SET l0_description=$1, l0_test_count=$2 WHERE ID=$3;" % eg_hosttable_prefix
        await connection.execute(q, description, test_count, pack['pack_id'])


async def autoSubscribeClients(connection):
    '''
    This is derived from "wl_admin.py" from function "chain_subscribe()"
    '''
    print('\nAUTO SUBSCRIBING CLIENTS')
    # Below code is picked from the code of wl_admin.py, to maintain consistency in the process
    wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")

    # Create a map of exam ids (L0, L2) and the various packages they are covered in (one to many)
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
        packages_required_for_sub_exams = list(set(packages_required_for_sub_exams))
        # Insert references into WL clients table from above chosen packages if, they don't exist already
        q = '''
            INSERT INTO eg_%s_exam_package_wl_client(ID, l0_description, l0_orig_price, l0_curr_price, l0_test_count)
                SELECT ID, '__', orig_price, price, 0
                FROM eg_exam_packages
                WHERE level_applicable = ANY(array[0, 2])
                AND ID NOT IN (
                    SELECT ID
                    FROM eg_%s_exam_package_wl_client
                )
                AND ID = ANY($1::int[])
            RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
        res = await connection.fetch(q, packages_required_for_sub_exams)
        if res:
            await updateL0WLPackInfo(connection, eg_hosttable_prefix)
            print('>> Package added for client:', wlc['domain'])
            for r in res:
                print('   |', r)


async def genPackByFlavours(connection, flavours, level_applicable, L2_ids, PACKAGE_NAME, PACKAGE_TYPE):
    packages_created = []
    description = '-'
    for fl in flavours:
        # SUBTASK A: Update "eg_exam_packages"
        q = '''
            INSERT INTO
                eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility, level_applicable)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING
                ID;
            '''
        pid = await connection.fetchval(q, PACKAGE_NAME, PACKAGE_TYPE, description, fl[3], fl[2], fl[1], fl[0], level_applicable)
        print('>> Added package in eg_exam_packages: %s (%s days)' % (PACKAGE_NAME, fl[1]))
        packages_created.append(pid)
        # SUBTASK B: Update "eg_l2_id_package_map"
        for L2 in L2_ids:
            q = "INSERT INTO eg_l2_id_package_map(l2_id, package_id) VALUES($1, $2);"
            print('   | Updating eg_l2_id_package_map: L2_id', L2)
            await connection.execute(q, L2, pid)
    return packages_created


async def createPackL0(connection, PACKAGE_NAME, L0_IDS, PACKAGE_TYPE, flavours):
    # Get a package name if not provided
    if not PACKAGE_NAME:
        # Explicitly checking for ID and Level, as they are passed by user, and error-prone
        q = "SELECT exam_name FROM eg_exams WHERE level=0 AND ID=$1;"
        PACKAGE_NAME = await connection.fetchval(q, L0_IDS[0])

    print('\nADDING PACKAGE: %s --> %s' % (PACKAGE_NAME, PACKAGE_TYPE))
    L2_IDS = []
    q = '''
        SELECT ID FROM eg_exams WHERE parent_id IN (
            SELECT ID FROM eg_exams WHERE parent_id = ANY($1::int[]) AND level=1
        ) AND level=2;
        '''
    L2_IDS = [_['id'] for _ in await connection.fetch(q, L0_IDS)]
    packages_created = await genPackByFlavours(connection, flavours, 0, L2_IDS, PACKAGE_NAME, PACKAGE_TYPE)

    # Update "eg_examid_package_map_theoretical"
    # This will really help in future to ensure the L2_IDS are correctly mapped to their parents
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

    print('\nADDING PACKAGE: %s --> %s' % (PACKAGE_NAME, PACKAGE_TYPE))
    packages_created = await genPackByFlavours(connection, flavours, 2, L2_IDS, PACKAGE_NAME, PACKAGE_TYPE)

    # Update "eg_examid_package_map_theoretical"
    # This will really help in future to ensure the L2_IDS are correctly mapped to their parents
    print('\nUPDATING eg_examid_package_map_theoretical')
    for pid in packages_created:
        print('>> Updating for package: %s (%s)' % (PACKAGE_NAME, pid))
        for l2_id in L2_IDS:
            q = "INSERT INTO eg_examid_package_map_theoretical(exam_id, package_id) VALUES($1, $2);"
            print('   | Updating for L2:', l2_id)
            await connection.execute(q, l2_id, pid)
    return packages_created


EXISTING_PACKAGE_TYPE = ['PT_1', 'PT_2', 'PT_3', 'PT_4']

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    ################################################################################
    PACKAGE_TYPE = EXISTING_PACKAGE_TYPE[3]
    visibility = 9                                      # Package visibility
    COUPON_GRP_CODES_TO_UPDATE = []
    flavours = [(visibility, 30, 80, 50)]               # [visibility, validity, original_price, current_price]
    ################################################################################
    PACKAGE_NAME = None         # When left None, the 1st exam_id name will be taken
    exam_ids = [393]
    ################################################################################

    async with pool.acquire() as connection:
        async with connection.transaction():
            # TASK 1: Generate Package
            packages_created = await createPackL2(connection, PACKAGE_NAME, exam_ids, PACKAGE_TYPE, flavours)

            # TASK 2: Update eg_coupongroup_package_map, with the ID of these packages on the coupon groups choosen
            q = "SELECT ID, group_name FROM eg_coupon_groups WHERE group_code = ANY($1::text[]);"
            coupon_group_ids =  await connection.fetch(q, COUPON_GRP_CODES_TO_UPDATE)
            for cgi in coupon_group_ids:
                ins_sequence = [[cgi['id'], pack_id] for pack_id in packages_created]
                q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                await connection.executemany(q, ins_sequence)
                print('Updated coupon package map for coupon group:', cgi['group_name'])
            
            # TASK 3: Auto add to exam_package_wl_client for any client that might have subscibed to the L0 for which package was added
            await autoSubscribeClients(connection)


async def deletepackage():
    pack_id = 1012
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID=$1" % wlc['id']
                await connection.execute(q, pack_id)
            q = "DELETE FROM eg_examid_package_map_theoretical WHERE package_id=$1"
            await connection.execute(q, pack_id)
            q = "DELETE FROM eg_l2_id_package_map WHERE package_id=$1"
            await connection.execute(q, pack_id)
            q = "DELETE FROM eg_exam_packages WHERE id=$1"
            await connection.execute(q, pack_id)

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 1:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(deletepackage())