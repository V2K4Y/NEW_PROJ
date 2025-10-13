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
import asyncpg, asyncio, json
from collections import OrderedDict
from tornado.web import escape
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
        SELECT EEP.ID AS pack_id, EEPWL.pack_name, EEP.level_applicable, EEP.pack_type
        FROM eg_%s_exam_package_wl_client AS EEPWL
        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID;
        ''' % eg_hosttable_prefix
    packages = await connection.fetch(q)

    # Below pack types are the ones that unlock only 1 exam in the level they are applicable.
    # This check will allow to ignore the current level name, and treat the package as though belonging to the next level
    # just for the same of filling inner details
    same_level_single_unlock = ['PT_1', 'PT_2', 'PT_4', 'PT_5']

    for pack in packages:
        #######################################################################################
        '''
        Query level differentiation:
            • JA is used to refer to L0 / L2 depending on level_applicable 1 / 2 respectively
            • JB is used to refer to L1 / L3 depending on level_applicable 1 / 2 respectively
            • JC is used to refer to L2 / L4 depending on level_applicable 1 / 2 respectively
        '''

        level_applicable = pack['level_applicable']
        if pack['pack_type'] in same_level_single_unlock:
            # Increase the level applicable so that contents of next level are shown in dscription
            # This is needed because when a package is applicable at Level but it only unlocks 1 exam at that level.
            # In that case there is no need to keep the top level name in the JSON as the views will be very empty.
            # and inner details will come only on hover. So better to take the immediate inner levels to the outside.
            level_applicable += 1

        if level_applicable == 0:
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

        elif level_applicable == 1:
            # Get the subscribed L2s with their parnet relationship whose name will come in description
            # Currently no L1 package is defined. But sometimes a given L0 package is treated as L1 only for the sake of extracting name.
            # This is well defined at the start of this function.
            q = '''
                SELECT L1.exam_name AS JA, L2.exam_name AS JB, L3.section_name AS JC, L2.ID AS count_param
                FROM eg_exams AS L1
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L3.ID
                WHERE L3.ID IN (
                    SELECT l3_id
                    FROM eg_l3_id_package_map AS LIPM
                    WHERE LIPM.package_id = $1
                )
                ORDER BY L1.popularity, L2.popularity, L3.popularity;
                ''' % eg_hosttable_prefix

        elif level_applicable == 2:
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

        elif level_applicable == 3:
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

        elif level_applicable == 4:
            # Currently no L4 package is defined. But sometimes a given L3 package is treated as L4 only for the sake of extracting name.
            # This is well defined at the start of this function.
            q = '''
                SELECT L4.section_name AS JA, L5.test_name AS JB, L5.test_name AS JC, L4.id AS count_param
                FROM eg_sections AS L4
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
                ORDER BY L4.popularity, ETM.popularity;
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
            AND ETM.visibility = 9;
            ''' % (eg_hosttable_prefix, 'exam_id' if level_applicable in [0, 1, 2] else ('parent_id' if level_applicable == 3  else 'id'))
        test_count = await connection.fetchval(q, set([_['count_param'] for _ in candidates]))
        pack_name = pack['pack_name']

        JA_groups = OrderedDict()
        for cand in candidates:
            JA, JB, JC = cand['ja'], cand['jb'], cand['jc']
            if JA not in JA_groups:
                JA_groups[JA] = OrderedDict()
            if JB not in JA_groups[JA]:
                JA_groups[JA][JB] = []
            JA_groups[JA][JB].append(JC)
        #######################################################################################
        # Generate HTML
        breakdown_candidates = OrderedDict()
        for JA_name, JB_groups in JA_groups.items():
            temp = OrderedDict()
            for JB_name, JCs in JB_groups.items():
                if len(JCs) == 1:
                    # With 1 child, JA and JB name is same. So we keep the 3rd JC empty for symmetry, and let the end client not render it.
                    temp[JB_name] = []
                else:
                    temp[JB_name] = JCs
            breakdown_candidates[JA_name] = temp

        DS = dict()
        DS['descendents'] = breakdown_candidates
        DS['description'] = "Buy the best online tests available for %s in the lowest price. This will cover all the exams listed below:" % pack_name
        DS = json.dumps(DS)
        #######################################################################################
        # Update database
        q = "UPDATE eg_%s_exam_package_wl_client SET pack_descr=$1, l5_test_count=$2 WHERE ID=$3;" % eg_hosttable_prefix
        await connection.execute(q, DS, test_count, pack['pack_id'])

async def updateMetaValueInGeneralConfigTable(connection, package_type, flavours):
    pt_data = {str(fl[1]): fl[3] for fl in flavours}  # {validity: current_price}
    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
    row = await connection.fetchrow(q, 'default_base_price_sharing_prices_map')
    if not row:
        return

    meta_value = row['meta_value']
    data = escape.json_decode(meta_value)
    if 'model_breakdown' not in data:
        return

    if package_type not in data['model_breakdown']:
        data['model_breakdown'][package_type] = pt_data

        async with connection.transaction():
            q = "UPDATE eg_general_configurations_data SET meta_value = $2 WHERE meta_key = $1;"
            await connection.execute(q, 'default_base_price_sharing_prices_map', escape.json_encode(data))

async def updateCouponPopupJSON(connection, eg_hosttable_prefix, exclude_coupon_groups, reduce_json_data_of_coupon_grp_ids):
    additional_q = ""
    query_data = []
    if exclude_coupon_groups:
        additional_q = "AND group_code != ALL($1::TEXT[])"
        query_data.append(exclude_coupon_groups)
    async with connection.transaction():
        q = "SELECT ID, level_applicable FROM eg_coupon_groups WHERE activation_code_only=true %s;" % additional_q
        groups = await connection.fetch(q, *query_data)

        for grp in groups:
            '''
            Query level differentiation:
                • JA is used to refer to L0 / L2 depending on level_applicable 1 / 2 respectively
                • JB is used to refer to L1 / L3 depending on level_applicable 1 / 2 respectively
                • JC is used to refer to L2 / L4 depending on level_applicable 1 / 2 respectively
            '''
            if grp['level_applicable'] == 0:
                q = '''
                    SELECT L0.exam_name AS JA, L1.exam_name AS JB, L2.exam_name AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EEPWC.pack_name, _L2.ID AS l2_id
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        INNER JOIN eg_sections as _L3 ON _L3.ID = EPM.l3_id
                        INNER JOIN eg_exams as _L2 ON _L2.ID = _L3.exam_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EEPWC.pack_name, l2_id
                    ) AS X
                    INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = X.l2_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = EES.ID
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    ORDER BY L0.popularity, L1.exam_name, L1.popularity, L2.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
            elif grp['level_applicable'] == 2:
                # Below we have given an "INNER JOIN" on "Level 1" exams just for the sake of "ORDER BY" so that we can
                # make all L2s belonging to the same L1 appear together in the popup JSON
                q = '''
                    SELECT L2.exam_name AS JA, L3.section_name AS JB, L4.section_name AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EPM.l3_id, EEPWC.pack_name
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EPM.l3_id, EEPWC.pack_name
                    ) AS X
                    INNER JOIN eg_sections AS L3 ON L3.ID = X.l3_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                    ORDER BY L1.popularity, L1.ID, L2.popularity, L3.popularity, L4.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
            elif grp['level_applicable'] == 3:
                q = '''
                    SELECT L3.section_name AS JA, L4.section_name AS JB, L5.test_name AS JC, X.package_id, X.pack_name
                    FROM (
                        SELECT EPM.package_id, EPM.l3_id, EEPWC.pack_name
                        FROM eg_coupongroup_package_map AS CPM
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = CPM.package_id
                        INNER JOIN eg_l3_id_package_map AS EPM ON CPM.package_id = EPM.package_id
                        WHERE CPM.coupongroup_id=$1
                        GROUP BY EPM.package_id, EPM.l3_id, EEPWC.pack_name
                    ) AS X
                    INNER JOIN eg_sections AS L3 ON L3.ID = X.l3_id
                    INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                    INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                    ORDER BY L3.popularity, L4.popularity;
                    ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
            else:
                continue
            res = await connection.fetch(q, grp['id'])
            if not res:
                continue
            order = OrderedDict()
            for r in res:
                pack_name = r['pack_name']
                JB, JC = r['jb'], r['jc']
                if pack_name in order:
                    if JB in order[pack_name][1]:
                        order[pack_name][1][JB].append(JC)
                    else:
                        order[pack_name][1][JB] = [JC]
                else:
                    order[pack_name] = [r['package_id'], OrderedDict([(JB, [JC])])]

            dmp_data = []
            for key, value in order.items():
                # limiting data with for coupon group id which generates heavy JSON FILES
                if grp['id'] in reduce_json_data_of_coupon_grp_ids:
                    # Modify the data with ellipsis if needed
                    data = [
                        (k, (v[:5] + ['...']) if len(v) > 5 else v)
                        for k, v in list(value[1].items())[:5]
                    ]
                    # Append module count text if there are more than 5 items
                    if len(value[1]) > 5:
                        remaining_count = len(value[1]) - 5
                        display_count = remaining_count
                        if remaining_count > 10:
                            display_count = "%s+" % ((remaining_count // 10) * 10)
                        else:
                            display_count = str(remaining_count)
                        data.append(("%s module%s" % (display_count, "s" if remaining_count > 1 else ""), [""]))
                    dmp_data.append([key, value[0], data])
                else:
                    # Append the entire items without modification for non-matching IDs
                    dmp_data.append([key, value[0], list(value[1].items())])

            with open('../../static/json/coupon_menu/coupgrp_%s_%s.json' % (eg_hosttable_prefix, grp['id']), 'w') as f: 
                f.write(json.dumps(dmp_data))


async def autoSubscribeClients(connection, client_id, pack_level, exam_ids, packages_created, enable_package, exclude_coupon_groups, reduce_json_data_of_coupon_grp_ids):
    print('\nAUTO SUBSCRIBING CLIENTS')
    # Below code is picked from the code of wl_admin.py, to maintain consistency in the process
    if client_id is None:
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
    else:
        wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients WHERE ID=$1 ORDER BY ID;", client_id)

    for wlc in wl_clients:
        eg_hosttable_prefix = wlc['id']
        # Update coupon pop-up JSON in general
        await updateCouponPopupJSON(connection, eg_hosttable_prefix, exclude_coupon_groups, reduce_json_data_of_coupon_grp_ids)

        # Check if the package needs to be sent to the client. It may happen that the client doesn't have the exam_ids
        if pack_level in [0, 1, 2]:
            q = "SELECT COUNT(1) FROM eg_%s_exam_subscription WHERE ID = ANY($1::int[]);" % eg_hosttable_prefix
            if not await connection.fetchval(q, exam_ids):
                print('>> Skipping domain as exam is not present:', wlc['domain'])
                continue
        elif pack_level == 3:
            q = "SELECT COUNT(1) FROM eg_%s_section_subscription WHERE ID = ANY($1::int[]);" % eg_hosttable_prefix
            if not await connection.fetchval(q, exam_ids):
                print('>> Skipping domain as exam is not present:', wlc['domain'])
                continue
        else:
            raise Exception("Inavlid level provided")

        q = '''
            SELECT meta_value
            FROM eg_whitelabel_client_features
            WHERE client_id = $1 AND meta_key = $2;
            '''
        currency_id = await connection.fetchval(q, wlc['id'], 'ft_allow_international_currency')
        if currency_id:
            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = $1;
                '''
            supported_currency = await connection.fetchval(q, 'supported_currency_mapping')
            currency_exchange_rate = escape.json_decode(supported_currency)[currency_id]['exchange_rate']
        else:
            currency_exchange_rate = 1
        # Insert references into WL clients table from above chosen packages if, they don't exist already
        q = '''
            INSERT INTO eg_%s_exam_package_wl_client(ID, pack_name, pack_descr, pack_orig_price, pack_curr_price, l5_test_count)
                SELECT ID, pack_name, '__', orig_price/$1, price/$1, 0
                FROM eg_exam_packages
                WHERE level_applicable = ANY(array[0, 2, 3])
                AND ID NOT IN (
                    SELECT ID
                    FROM eg_%s_exam_package_wl_client
                ) AND ID = ANY($2::int[]) AND visibility=9
            RETURNING ID;''' % (eg_hosttable_prefix, eg_hosttable_prefix)
        res = await connection.fetch(q, currency_exchange_rate, packages_created)
        if enable_package:
            # Getting allowed package data for clien
            q = '''
                SELECT meta_value 
                FROM eg_whitelabel_client_features 
                WHERE meta_key = $1 AND client_id = $2;
                '''
            allowed_package_data = await connection.fetchval(q, 'ft_allow_package', eg_hosttable_prefix)
            if allowed_package_data:
                allowed_package_data = escape.json_decode(allowed_package_data)
                allowed_package_data['custom_packages'].extend(packages_created)
            else:
                allowed_package_data = {
                    "allowed_packages": [],
                    "allow_only_owned_packs": False,
                    "excluded_packages": [],
                    "custom_packages": packages_created
                }
            q = '''
                INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                VALUES($1, $2, $3)
                ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $3;
                '''
            await connection.execute(q, eg_hosttable_prefix, 'ft_allow_package', escape.json_encode(allowed_package_data))
        if res:
            await updatePackInfo(connection, eg_hosttable_prefix)
            print('>> Inherited following packages')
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


EXISTING_PACKAGE_TYPE = ['PT_1', 'PT_2', 'PT_3', 'PT_4', 'PT_5', 'PT_6', 'PT_7', 'PT_8', 'PT_9', 'PT_10', 'PT_12']


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    ################################################################################
    PACKAGE_TYPE = EXISTING_PACKAGE_TYPE[3]
    visibility = 9                                                  # Package visibility
    COUPON_GRP_CODES_TO_UPDATE = ['1008']                           # "1008" is by default added as it covers all the packages
    REDUCE_JSON_DATA_OF_COUPON_GRP_IDS = [178, 208]
    EXCLUDE_COUPON_GRP_CODES = ['1098']                             # 1098 Group code is belongs to All Products Key coupon group which is excluded because its JSON is very heavy in size and it is not required.
    flavours = [(visibility, 30, 198, 49), (visibility, 90, 398, 99), (visibility, 365, 798, 299)]                       # [visibility, validity, original_price, current_price] change because base price is updated
    ################################################################################
    PACKAGE_NAME = None                                             # When left None, the 1st exam_id name will be taken
    ################################################################################
    client_id = 100                                                 # Client id for which the package will be auto-updated. When left None, its updated for all

    pack_level = 2                                                  # It will be used only for the function "autoSubscribeClients()"
    enable_package_on_clients_portal = False                        # This value will be true in case if the package is generated for some specific clients.
    all_packs_created = []
    async with pool.acquire() as connection:
        async with connection.transaction():
            for exam_ids in [[921]]:
                # TASK 1: Generate Package
                packages_created = await createPackL2(connection, PACKAGE_NAME, exam_ids, PACKAGE_TYPE, flavours)
                all_packs_created.extend(packages_created)

                # TASK 2: Update eg_coupongroup_package_map, with the ID of these packages on the coupon groups choosen
                q = "SELECT ID, group_name FROM eg_coupon_groups WHERE group_code = ANY($1::text[]);"
                coupon_group_ids =  await connection.fetch(q, COUPON_GRP_CODES_TO_UPDATE)
                for cgi in coupon_group_ids:
                    ins_sequence = [[cgi['id'], pack_id] for pack_id in packages_created]
                    q = "INSERT INTO eg_coupongroup_package_map (coupongroup_id, package_id) VALUES ($1, $2);"
                    await connection.executemany(q, ins_sequence)
                    print('Updated coupon package map for coupon group:', cgi['group_name'])

                # TASK 3: Auto add to exam_package_wl_client for any client that might have subscibed to the L0 for which package was added
                await autoSubscribeClients(connection, client_id, pack_level, exam_ids, packages_created, enable_package_on_clients_portal, EXCLUDE_COUPON_GRP_CODES, REDUCE_JSON_DATA_OF_COUPON_GRP_IDS)

            # TASK 4: Update the meta value for the meta key 'default_base_price_sharing_prices_map' in the table 'eg_general_configurations_data'
            await updateMetaValueInGeneralConfigTable(connection, PACKAGE_TYPE, flavours)

    print('Packages created:', all_packs_created)
    print(">>>> Important: Add the newly created packages to the 'autoRemoveNotOwnedPackages.py' script to prevent removal. Also execute the 'autoAssignBundleIdToPackages.py' script to assign bundle IDs to the new packages.")


async def deletepackage():
    pack_ids = [1544, 1545, 1546, 1547, 1548, 1549]
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            wl_clients = await connection.fetch("SELECT ID, domain FROM eg_whitelabel_clients ORDER BY ID;")
            for wlc in wl_clients:
                q = "DELETE FROM eg_%s_exam_package_wl_client WHERE ID=ANY($1::int[]);" % wlc['id']
                await connection.execute(q, pack_ids)
                q = "DELETE FROM eg_%s_payment_temp_session WHERE package_id=ANY($1::int[]);" % wlc['id']
                await connection.execute(q, pack_ids)
            q = "DELETE FROM eg_examid_package_map_theoretical WHERE package_id=ANY($1::int[]);"
            await connection.execute(q, pack_ids)
            q = "DELETE FROM eg_coupongroup_package_map WHERE package_id=ANY($1::int[]);"
            await connection.execute(q, pack_ids)
            q = "DELETE FROM eg_l3_id_package_map WHERE package_id=ANY($1::int[]);"
            await connection.execute(q, pack_ids)
            q = "DELETE FROM eg_exam_packages WHERE id=ANY($1::int[]);"
            await connection.execute(q, pack_ids)


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(deletepackage())