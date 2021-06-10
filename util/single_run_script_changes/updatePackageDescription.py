from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio, json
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
        SELECT EEP.ID AS pack_id, EEPWL.ID AS client_id,  EEPWL.pack_name, EEP.level_applicable, EEP.pack_type
        FROM eg_%s_exam_package_wl_client AS EEPWL
        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EEPWL.ID
        WHERE EEPWL.pack_descr = $1;
        ''' % eg_hosttable_prefix
    packages = await connection.fetch(q, '__')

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
        q = "UPDATE eg_%s_exam_package_wl_client SET pack_descr=$1 where id = $2 ;"% eg_hosttable_prefix
        await connection.fetch(q, DS, pack['client_id'] )
        print(">> Updated package description for %s" % eg_hosttable_prefix)
        

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        q = "SELECT ID FROM eg_whitelabel_clients;"
        wl_clients = await connection.fetch(q)

        for wlc in wl_clients:
            async with connection.transaction():
                await updatePackInfo(connection, wlc['id'])


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())