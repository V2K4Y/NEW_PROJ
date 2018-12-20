'''
This utlity has 2 tasks:
    1. Delete incorrect L2s lying in "eg_examid_package_map"
        > This happens when some L2's change their L0s, old L2 in "eg_examid_package_map" need to be deleted
    2. Update package names in "eg_exam_packages"
    3. To automatically add missing packages into eg_examid_package_map,
        > This happens when L2 exam were created post package-creation.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
from copy import deepcopy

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
            # Initializing various variables to be used throughout
            q = '''
            SELECT L0.ID AS l0_id, L0.exam_name AS l0_name, L2.ID AS l2_id, L1.exam_name AS l1_name, L2.exam_name AS l2_name
            FROM eg_exams AS L2
            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
            WHERE L2.level=2;
            '''
            res = await connection.fetch(q)
            L2_L0_MAP = {L2['l2_id']:[L2['l0_id'], L2['l0_name'], L2['l1_name'], L2['l2_name']] for L2 in res}
            L0_L2_MAP = dict()
            for L2 in res:
                if L2['l0_id'] in L0_L2_MAP:
                    L0_L2_MAP[L2['l0_id']].add(L2['l2_id'])
                else:
                    L0_L2_MAP[L2['l0_id']] = {L2['l2_id']}

            q = "SELECT * FROM eg_exam_packages WHERE level_applicable=0 AND visibility=9;"
            L0_packages = await connection.fetch(q)
            L0_and_L0_packmap = dict()
            for llp in L0_packages:
                if llp['exam_id'] in L0_and_L0_packmap:
                    L0_and_L0_packmap[llp['exam_id']].append(llp)
                else:
                    L0_and_L0_packmap[llp['exam_id']] = [llp]

            # STEP 1: Deleting Incorrect
            print('## FINDING MISMATCHING L2 <--> L1 relationship')
            for L0_pack in L0_packages:
                q = "SELECT ID, exam_id FROM eg_examid_package_map WHERE package_id=$1;"
                L2s_in_package = await connection.fetch(q, L0_pack['id'])
                for L2 in L2s_in_package:
                    if L2['exam_id'] in L2_L0_MAP:
                        if L0_pack['exam_id'] != L2_L0_MAP[L2['exam_id']][0]:
                            print('  >> Mismatching id in pack: %s(%s) --> %s' % (L0_pack['pack_name'], L0_pack['id'], (L2_L0_MAP[L2['exam_id']][1], L2_L0_MAP[L2['exam_id']][2], L2_L0_MAP[L2['exam_id']][3], L2['exam_id'])))
                            if db_commit:
                                q = "DELETE FROM eg_examid_package_map WHERE package_id=$1 AND exam_id=$2;"
                                await connection.fetch(q, L0_pack['id'], L2['exam_id'])
                                print('    | Deleted above pack')
                    else:
                        pass
                        #print('# Missing L2 in package', L0_pack['pack_name'], '(%s)' % L2['exam_id'])
            print()

            # STEP 2: Update exam name in "eg_exam_packages"
            print('## Updating package names')
            for package in L0_packages:
                q = '''
                    UPDATE eg_exam_packages
                    SET pack_name = eg_exams.exam_name
                    FROM eg_exams
                    WHERE eg_exam_packages.ID = $1
                    AND eg_exams.ID = $2
                    AND eg_exams.level=0
                    RETURNING eg_exam_packages.ID
                    '''
                if db_commit:
                    a = await connection.fetch(q, package['id'], package['exam_id'])
                    print('  | Total updated names for package ID %s:' % package['id'], len(a))
            print()

            # STEP 3: Fix missing packages in "eg_examid_package_map"
            print('## FINDING MISSING L2s that are not yet mapped in "eg_examid_package_map"')
            for L0_exam_id, L2_set in L0_L2_MAP.items():
                if L0_exam_id in L0_and_L0_packmap:
                    for package in L0_and_L0_packmap[L0_exam_id]:
                        # Single L0 can have multiple L0 type packages mapped to it
                        q = "SELECT exam_id FROM eg_examid_package_map WHERE package_id=$1;"
                        L2s_in_package = {_['exam_id'] for _ in await connection.fetch(q, package['id'])}
                        for L2 in L2_set:
                            if L2 not in L2s_in_package:
                                print('    | Missing L2:', L2_L0_MAP[L2])
                                if db_commit:
                                    q = "INSERT INTO eg_examid_package_map(exam_id, package_id) VALUES($1, $2);"
                                    await connection.execute(q, L2, package['id'])
                                    print('    | Inserted L2 in eg_examid_package_map:', L2_L0_MAP[L2])
                else:
                    print('\n@@ Holy Cow. Missing entire L0:', L0_exam_id, '\n  Use the utility generateL0package.py\n')
            print()


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(False))