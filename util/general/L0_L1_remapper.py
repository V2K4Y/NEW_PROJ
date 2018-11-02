from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
from collections import OrderedDict
from werkzeug.utils import secure_filename

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)

import asyncpg
import json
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


# Old version, less magical
async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ########################
    SECURENAME__EXAMNAME_MAPPING = {
        'L1': dict()
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT exam_name FROM eg_exams WHERE level=1;"
            res = await connection.fetch(q)
    for ex in res:
        sname = secure_filename(ex['exam_name'])
        SECURENAME__EXAMNAME_MAPPING['L1'][sname] = ex['exam_name']
    ######################

    # dmp
    orig_set = set()
    for f1 in glob.glob("../Major Categories/dmp/*"):
        f1 = os.path.basename(f1)
        f1 = SECURENAME__EXAMNAME_MAPPING['L1'][f1]
        orig_set.add(f1)
    # dmp22
    final_set = set()
    final_set_mapping = dict()
    for f1 in glob.glob("../Major Categories/dmp22/*/*"):
        parent = os.path.basename(os.path.dirname(f1))
        popularity = int(re.match(r'([0-9]+)\.', parent).group(1))
        parent = parent.replace("%s." % popularity, '')
        if parent not in final_set_mapping:
            final_set_mapping[parent] = [popularity, []]
        f1 = os.path.basename(f1)
        f1 = SECURENAME__EXAMNAME_MAPPING['L1'][f1]
        final_set_mapping[parent][1].append(f1)
        final_set.add(f1)

    relocated_folders = final_set - orig_set

    print(len(orig_set))
    print(len(final_set))
    print(len(relocated_folders))

    # Create new L0's
    async with pool.acquire() as connection:
        for exam_name, children in final_set_mapping.items():
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_exams (exam_name, level, popularity)
                    VALUES ($1, 0, $2)
                    '''
                await connection.execute(q, exam_name, children[0])

    # UPDATE THE MAPPING FOR EXISTING L1's
    async with pool.acquire() as connection:
        async with connection.transaction():
            for exam_name, children in final_set_mapping.items():
                # Get parent ID
                q = "SELECT * FROM eg_exams WHERE exam_name=$1 AND level=0;"
                res = await connection.fetch(q, exam_name)
                if len(res) > 1:
                    import sys
                    print('FATAL ERROR: Multiple selects')
                    print(res)
                    sys.exit()
                else:
                    pid = res[0]['id']

                # Join connections for existing L1
                for child in children[1]:
                    q = '''
                    UPDATE eg_exams
                    SET
                        parent_id=$1
                    WHERE
                        exam_name=$2
                    AND
                        level=1
                    '''
                    await connection.execute(q, pid, child)
    ######################


# New version, more magical
async def magic():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    ########################
    L1_ID_NAME_MAPPING = dict()
    L1_NAME_ID_MAPPING = dict()
    L1_L2_MAPPING = dict()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, exam_name, parent_id, level FROM eg_exams WHERE level=1 OR level=2;"
            res = await connection.fetch(q)
    # Get all L1's
    for x in res:
        if x['level'] == 1:
            L1_L2_MAPPING[x['exam_name']] = []
            L1_ID_NAME_MAPPING[x['id']] = x['exam_name']
            L1_NAME_ID_MAPPING[x['exam_name']] = x['id']
    # Put L1's in L2
    for x in res:
        if x['level'] == 2:
            L1_L2_MAPPING[L1_ID_NAME_MAPPING[x['parent_id']]].append(x['exam_name'])
    ######################
    def getRealName(level, name):
        if level == 1:
            for L1 in L1_L2_MAPPING.keys():
                if secure_filename(L1) == name:
                    return L1
        if level == 2:
            for L1, L2s in L1_L2_MAPPING.items():
                for L2 in L2s:
                    if secure_filename(L2) == name:
                       return L2

    #################
    # dmp
    orig_set = []
    orig_set_mapping = dict()
    for f1 in glob.glob("../Major Categories/dmp/*/*"):
        L1 = os.path.basename(os.path.dirname(f1)).strip()
        L2 = os.path.basename(f1).strip()
        orig_set.append(L1)
        #orig_set.append(L2)
        if L1 not in orig_set_mapping:
            orig_set_mapping[L1] = []
        orig_set_mapping[L1].append(L2)
    # dmp22
    final_set = []
    final_set_mapping = dict()
    for f1 in glob.glob("../Major Categories/dmp22/*/*/*"):
        L0 = os.path.basename(os.path.dirname(os.path.dirname(f1)))
        L1 = os.path.basename(os.path.dirname(f1)).strip()
        L2 = os.path.basename(f1).strip()
        popularity = int(re.match(r'([0-9]+)\.', L0).group(1))
        L0 = L0.replace("%s." % popularity, '').strip()
        final_set.append(L1)
        #final_set.append(L2)
        if L0 not in final_set_mapping:
            final_set_mapping[L0] = [popularity, dict()]
        if L1 not in final_set_mapping[L0][1]:
            final_set_mapping[L0][1][L1] = []
        final_set_mapping[L0][1][L1].append(L2)
    print('Original L1 + L2:', len(orig_set))
    print('Final L1 + L2:', len(final_set))
    #################

    ###################################
    # Create new L0's
    ADDED_L0_NAME_ID_MAPPING = dict()
    async with pool.acquire() as connection:
        for exam_name, children in final_set_mapping.items():
            async with connection.transaction():
                q = '''
                    INSERT INTO eg_exams (exam_name, level, popularity)
                    VALUES ($1, 0, $2) RETURNING ID
                    '''
                lid = await connection.fetchval(q, exam_name, children[0])
                ADDED_L0_NAME_ID_MAPPING[exam_name] = lid
    ###################################

    #################
    # Find L1s Deleted (but don't delete from database (need to change the dependant L2 into new L1 first)
    DELETED_L1 = []
    count_del = 0
    print('\n==========================')
    for o_L1, o_L2s in orig_set_mapping.items():
        found = False
        for f_L0, f_L1s in final_set_mapping.items():
            if found:
                break
            for f_L1 in f_L1s[1].keys():
                if o_L1 == f_L1:
                    found = True
                    break
        if not found:
            DELETED_L1.append(o_L1)
            print('Deleted L1:', o_L1)
            count_del += 1
    print('> Total Deleted:', count_del)

    # Find newly added L1s (add to the database as well)
    ADDED_L1 = []
    count_add = 0
    ADDED_L1_NAME_ID_MAPPING = dict()
    print('\n==========================')
    for f_L0, f_L1s in final_set_mapping.items():
        for f_L1 in f_L1s[1].keys():
            found = False
            for o_L1 in orig_set_mapping.keys():
                if o_L1 == f_L1:
                    found = True
                    break
            if not found:
                ADDED_L1.append(f_L1)
                print('Added L1:', f_L1)
                count_add += 1
                async with pool.acquire() as connection:
                    async with connection.transaction():
                        q = "INSERT INTO eg_exams (exam_name, parent_id, level) VALUES ($1, $2, 1) RETURNING ID"
                        lid = await connection.fetchval(q, f_L1, ADDED_L0_NAME_ID_MAPPING[f_L0])
                        ADDED_L1_NAME_ID_MAPPING[f_L1] = lid
    print('> Total Added:', count_add)

    # Find L2 Relocations and limit cases using DELETED_L1 and ADDED_L1 (also update the database)
    print('\n==========================')
    '''
    There has to be a precaution.
    We are checking that which L2 are now lying in a different L1 compared to their previous L1.
    Now there are corner cases because many L2s have the same name. So they get identified as being in a different L1.
    So we have to explicitly mention the L1s which are known to be relocated, and be limited to that only.
    Here is the algorithm:
        1. We start iterating in o_L1 -> o_L2
        2. We skip o_L1 which are not in DELETED_L1
        3. For each o_L2 we find its matching f_L2
        4. Then we check if f_L2's f_L1 is matching o_L2's o_L1
        5. If it doesn't matches, then we check if this f_L1 is in ADDED_L1
        6. If these conditins are satisfied, we found a candidate for relocation
    '''
    count_rel = 0
    for o_L1, o_L2s in orig_set_mapping.items():
        if o_L1 not in DELETED_L1:
            continue
        for o_L2 in o_L2s:
            relocated = False
            for f_L0, f_L1s in final_set_mapping.items():
                if relocated:
                    break
                for f_L1, f_L2s in f_L1s[1].items():
                    if relocated:
                        break
                    for f_L2 in f_L2s:
                        if o_L2 == f_L2:
                            if o_L1 != f_L1:
                                relocated = True
                                print('Relocated L2: (%s) shifted from L1: %s --> %s' % (o_L2, o_L1, f_L1))
                                count_rel += 1
                                async with pool.acquire() as connection:
                                    async with connection.transaction():
                                        q = "UPDATE eg_exams SET parent_id=$1 WHERE exam_name=$2 AND parent_id=$3 AND level=2;"
                                        sx_L2_real_name = getRealName(2, o_L2)
                                        sx_old_L1_id = L1_NAME_ID_MAPPING[getRealName(1, o_L1)]
                                        if ADDED_L1_NAME_ID_MAPPING.get(f_L1):
                                            sx_nex_L1_id = ADDED_L1_NAME_ID_MAPPING[f_L1]
                                        else:
                                            sx_nex_L1_id = L1_NAME_ID_MAPPING[getRealName(1, f_L1)]
                                        await connection.execute(q, sx_nex_L1_id, sx_L2_real_name, sx_old_L1_id)
                                break
    print('> Total Relocated:', count_rel)
    #################

    # DELETE OLD L1s from database
    for dl1 in DELETED_L1:
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "DELETE FROM eg_exams WHERE exam_name=$1 AND ID=$2 AND level=1;"
                sx_rn = getRealName(1, dl1)
                await connection.execute(q, sx_rn, L1_NAME_ID_MAPPING[sx_rn])
    
    # CONNECT EXISTING / ADDED L1 to L0
    async with pool.acquire() as connection:
        async with connection.transaction():
            for L0, L1s in final_set_mapping.items():
                lid = ADDED_L0_NAME_ID_MAPPING[L0]
                for L1 in L1s[1]:
                    q = '''
                    UPDATE eg_exams
                    SET
                        parent_id=$1
                    WHERE
                        exam_name=$2
                    AND
                        level=1
                    '''
                    await connection.execute(q, lid, getRealName(1, L1))
    #################

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        # Old version, less magical
        loop.run_until_complete(main())

    else:
        # New version, more magical
        loop.run_until_complete(magic())