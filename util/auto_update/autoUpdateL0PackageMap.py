'''
This utlity has 3 tasks:
    1. Delete mismatching theoritically allowed L2s & currently allocated L2 in eg_examid_package_map
    2. Delete the L2s in eg_examid_package_map, which cannot be reached from L0s
    3. Auto update eg_examid_package_map based on theoritically allowed L2s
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


async def main(db_commit=False):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            '''
            Aggregate following 3 data initially:
                1. All the L0s and their child L2s
                2. All packages and their IDS
                3. Theoritical L2s that each package should have
            '''

            # DATA 1
            L0_L2_MAP = dict()
            q = '''
                SELECT L0.ID AS l0_id, L0.exam_name AS l0_name, L2.ID AS l2_id, L1.exam_name AS l1_name, L2.exam_name AS l2_name
                FROM eg_exams AS L2
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                WHERE L2.level=2;
                '''
            res = await connection.fetch(q)
            for node in res:
                if node['l0_id'] in L0_L2_MAP:
                    L0_L2_MAP[node['l0_id']].add(node['l2_id'])
                else:
                    L0_L2_MAP[node['l0_id']] = {node['l2_id']}
            # This is just for informative purpose
            L2_L0_MAP = {L2['l2_id']:[L2['l0_id'], L2['l0_name'], L2['l1_name'], L2['l2_name']] for L2 in res}

            # DATA 2
            q = "SELECT * FROM eg_exam_packages WHERE level_applicable=0 AND visibility=9;"
            L0_packages = await connection.fetch(q)

            # DATA 3
            PACKAGE_THEORITICAL_L2s = dict()
            q = "SELECT * FROM eg_examid_package_map_theoretical;"
            for res in await connection.fetch(q):
                exam_id = res['exam_id']
                pid = res['package_id']
                if pid not in PACKAGE_THEORITICAL_L2s:
                    PACKAGE_THEORITICAL_L2s[pid] = []
                PACKAGE_THEORITICAL_L2s[pid].extend(L0_L2_MAP[exam_id])
            for key, value in PACKAGE_THEORITICAL_L2s.items():
                # Converting to set for efficient searches
                PACKAGE_THEORITICAL_L2s[key] = set(value)

            ################################################################################################
            # TASK 1, 2
            print('## FINDING MISMATCHING CUURENT PACK L2 <--> THEORITICALLY POSSIBLE L2s')
            for L0_pack in L0_packages:
                pid = L0_pack['id']
                q = "SELECT ID, exam_id AS L2_id FROM eg_examid_package_map WHERE package_id=$1;"
                for res in await connection.fetch(q, pid):
                    if res['l2_id'] not in PACKAGE_THEORITICAL_L2s[pid]:
                        if res['l2_id'] not in L2_L0_MAP:
                            # These are the cases when no L0 exists for the L1 or L2. These are old cases and shouldn't exist
                            q = "SELECT L1.exam_name AS L1_name, L2.exam_name AS L2_name FROM eg_exams AS L2 INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id AND L2.ID=$1;"
                            missing_l2_data = await connection.fetchrow(q, res['l2_id'])
                            print('  >> L0 non-existent for the given L2: %s --> (%s > %s)' % (L0_pack['pack_name'], missing_l2_data['l1_name'], missing_l2_data['l2_name']))
                        else:
                            l2_des = L2_L0_MAP[res['l2_id']]
                            print('  >> Mismatching id in pack: %s --> (%s > %s > %s)' % (L0_pack['pack_name'], l2_des[1], l2_des[2], l2_des[3]))
                        if db_commit:
                            q = "DELETE FROM eg_examid_package_map WHERE ID=$1;"
                            await connection.execute(q, res['id'])
                            print('    | Deleted above L2 from eg_examid_package_map')
            ################################################################################################

            ################################################################################################
            # TASK 3
            print('\n## AUTO UPDATING WITH THEORITICALLY ALLOWED L2s')
            for L0_pack in L0_packages:
                pid = L0_pack['id']
                q = "SELECT ID, exam_id AS L2_id FROM eg_examid_package_map WHERE package_id=$1;"
                currently_alloted_L2s = {_['l2_id'] for _ in await connection.fetch(q, pid)}
                for th_l2 in PACKAGE_THEORITICAL_L2s[pid]:
                    if th_l2 not in currently_alloted_L2s:
                        l2_des = L2_L0_MAP[th_l2]
                        print('    | Missing L2 in pack: %s --> (%s > %s > %s)' % (L0_pack['pack_name'], l2_des[1], l2_des[2], l2_des[3]))
                        if db_commit:
                            q = "INSERT INTO eg_examid_package_map(exam_id, package_id) VALUES($1, $2);"
                            await connection.execute(q, th_l2, pid)
            ################################################################################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(False))

