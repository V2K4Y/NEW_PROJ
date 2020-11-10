'''
This utlity has 3 tasks:
    1. Delete mismatching theoritically allowed L3s & currently allocated L3 in eg_l3_id_package_map
    2. Delete the L3s in eg_l3_id_package_map, which cannot be reached from L0s
    3. Auto update eg_l3_id_package_map based on theoritically allowed L3s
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


async def getL3sInL1(connection, l1_id):
    q = '''
        SELECT L3.ID AS l3_id
        FROM eg_exams AS L0
        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
        INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
        WHERE L2.level=2 AND L3.level=3 AND L1.ID=$1;
        '''
    db_result = await connection.fetch(q, l1_id)
    return [_['l3_id'] for _ in db_result]


async def main(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        # An experiment is being conducted to remove L2s inside specific L1 and make them act as independant of the packages created at their parent L0.
        # Hence we are making sure that those L1's L3s don't enter in the mapping for "PACKAGE_THEORITICAL_L3s" for known L0 packages like "Mega" or its immediate L0.
        all_l3s_in_csir_net_and_ugc_net = await getL3sInL1(connection, 614) + await getL3sInL1(connection, 125)
        package_exception_cases = {
            # From all variants of Mega Package, remove the L3 for L1s mentioned in "CSIR NET" and "UGC NET"
            981: all_l3s_in_csir_net_and_ugc_net,         # 1 month
            1018: all_l3s_in_csir_net_and_ugc_net,        # 3 month
            3807: all_l3s_in_csir_net_and_ugc_net,        # 6 month
            982: all_l3s_in_csir_net_and_ugc_net,         # 12 month
            # From all variants of Teaching Package, remove the L3 for L1s mentioned in "CSIR NET" and "UGC NET"
            969: all_l3s_in_csir_net_and_ugc_net,         # 1 month
            1004: all_l3s_in_csir_net_and_ugc_net,        # 3 month
            1504: all_l3s_in_csir_net_and_ugc_net,        # 6 month
            970: all_l3s_in_csir_net_and_ugc_net,         # 12 month
        }
        async with connection.transaction():
            '''
            Aggregate following 3 data initially:
                1. All the L0s, L1s, L2s and their child L3s
                2. All packages and their IDS
                3. Theoritical L3s that each package should have
            '''

            # DATA 1
            L0_L3_MAP = dict()
            q = '''
                SELECT L0.ID AS l0_id, L1.ID AS l1_id, L2.ID AS l2_id, L3.ID AS l3_id, L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                WHERE L2.level=2 AND L3.level=3;
                '''
            res = await connection.fetch(q)
            for node in res:
                l0_id, l1_id, l2_id, l3_id = node['l0_id'], node['l1_id'], node['l2_id'], node['l3_id']
                if l0_id not in L0_L3_MAP:
                    L0_L3_MAP[l0_id] = dict()
                if l1_id not in L0_L3_MAP[l0_id]:
                    L0_L3_MAP[l0_id][l1_id] = dict()
                if l2_id not in L0_L3_MAP[l0_id][l1_id]:
                    L0_L3_MAP[l0_id][l1_id][l2_id] = set()
                L0_L3_MAP[l0_id][l1_id][l2_id].add(l3_id)

            # This is just for informative purpose
            L3_L0_MAP = {L3['l3_id']:[L3['l0_name'], L3['l1_name'], L3['l2_name'], L3['l3_name']] for L3 in res}

            # DATA 2
            q = "SELECT * FROM eg_exam_packages WHERE visibility=9;"
            packages = await connection.fetch(q)

            # DATA 3
            PACKAGE_THEORITICAL_L3s = dict()
            for pack in packages:
                pid = pack['id']
                q = "SELECT * FROM eg_examid_package_map_theoretical WHERE package_id=$1;"
                theoritical_lids = await connection.fetch(q, pid)

                if pack['level_applicable'] == 0:
                    l0_ids = [tl['exam_id'] for tl in theoritical_lids]
                    PACKAGE_THEORITICAL_L3s[pid] = set()
                    # Get all theoritically possible L3s for these L0s
                    for l0_id in l0_ids:
                        for xx_l2s in L0_L3_MAP[l0_id].values():
                            for xx_l3s in xx_l2s.values():
                                PACKAGE_THEORITICAL_L3s[pid] |= xx_l3s

                elif pack['level_applicable'] == 2:
                    l2_ids = {tl['exam_id'] for tl in theoritical_lids}
                    PACKAGE_THEORITICAL_L3s[pid] = set()
                    # Get all theoritically possible L3s for these L2s
                    q = "SELECT ID FROM eg_sections WHERE exam_id = ANY($1::int[]) AND level=3;"
                    # The reason why L3s are not picked directly from L2 ids obtained above, is that if there exists a detched L2, L1 (detached implies that parent is missing)
                    # it can also enter into PACKAGE_THEORITICAL_L3s making it noisy. It has to be the most purest collection ever created in the world.
                    # And because L0_L3_MAP, is created using INNER JOINS, all parts in the hierarchy will be present.
                    for xx_l1s in L0_L3_MAP.values():
                        for xx_l2s in xx_l1s.values():
                            for xx_l2, xx_l3s in xx_l2s.items():
                                if xx_l2 in l2_ids:
                                    PACKAGE_THEORITICAL_L3s[pid] |= xx_l3s

                elif pack['level_applicable'] == 3:
                    # Mapping this is important because, just in case if the old connections are changed
                    PACKAGE_THEORITICAL_L3s[pid] = {tl['section_id'] for tl in theoritical_lids}

                else:
                    print('@@ INVALID LEVEL FOUND. UTILITY UPDATE NEEDED')
                    raise Exception

            # Remove the exceptional cases from "PACKAGE_THEORITICAL_L3s"
            for pid, exception_l3_array in package_exception_cases.items():
                for idx_pid, l3_id_to_remove in enumerate(exception_l3_array):
                    if idx_pid == 0:
                        print('>> Deleting exception cases for package id:', pid)
                    PACKAGE_THEORITICAL_L3s[pid].discard(l3_id_to_remove)

            ################################################################################################
            for pack in packages:
                if pack['level_applicable'] not in [0, 2, 3]:
                    continue
                pid = pack['id']
                q = "SELECT ID AS map_id, l3_id FROM eg_l3_id_package_map WHERE package_id=$1;"
                currently_alloted_L3s = await connection.fetch(q, pid)

                # TASK 1, 2 (Delete non-existent / mismatching mapping)
                for curr_l3 in currently_alloted_L3s:
                    l3_id = curr_l3['l3_id']
                    if l3_id not in PACKAGE_THEORITICAL_L3s[pid]:
                        if l3_id not in L3_L0_MAP:
                            # These are the cases when no L0 exists for given L3. These are old cases and shouldn't exist
                            q = '''
                                SELECT L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name
                                FROM eg_exams AS L1
                                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                                WHERE L3.ID=$1;
                                '''
                            missing_l3_data = await connection.fetchrow(q, l3_id)
                            print('  >> L0 non-existent for the given L3: %s --> (%s > %s > %s)' % (pack['pack_name'], missing_l3_data['l1_name'], missing_l3_data['l2_name'], missing_l3_data['l3_name']))
                        else:
                            l3_des = L3_L0_MAP[l3_id]
                            print('>> Mismatching id in pack: %s (%s - %s) --> (%s > %s > %s > %s)' % (pack['pack_name'], pack['pack_type'], pack['validity'], l3_des[0], l3_des[1], l3_des[2], l3_des[3]))
                            print('   | Pack ID    :', pack['id'])
                            print('   | Wrong L3 ID:', l3_id)
                        if db_commit:
                            q = "DELETE FROM eg_l3_id_package_map WHERE ID=$1;"
                            await connection.execute(q, curr_l3['map_id'])
                            print('   | Deleted above L3 from eg_l3_id_package_map')

                # TASK 3 (Update missing L3s)
                currently_alloted_L3s = {_['l3_id'] for _ in currently_alloted_L3s}
                for theoritical_l3_id in PACKAGE_THEORITICAL_L3s[pid]:
                    if theoritical_l3_id not in currently_alloted_L3s:
                        l3_des = L3_L0_MAP[theoritical_l3_id]
                        print('## MISSING L3 in pack: %s (%s - %s) --> (%s > %s > %s > %s)' % (pack['pack_name'], pack['pack_type'], pack['validity'], l3_des[0], l3_des[1], l3_des[2], l3_des[3]))
                        if db_commit:
                            q = "INSERT INTO eg_l3_id_package_map(l3_id, package_id) VALUES($1, $2);"
                            await connection.execute(q, theoritical_l3_id, pid)
                            print('   | Inserted above L3 into eg_l3_id_package_map')
            ################################################################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(True))

