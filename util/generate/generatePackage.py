from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import requests
from collections import OrderedDict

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


async def INIT_MAP(pool):
    MAP = dict()
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=0;"
            L0s = await connection.fetch(q)
            q = "SELECT ID, exam_name, parent_id FROM eg_exams WHERE level=1;"
            L1s = await connection.fetch(q)
            q = "SELECT ID, exam_name, parent_id FROM eg_exams WHERE level=2 ORDER BY exam_name;"
            L2s = await connection.fetch(q)
    for L0 in L0s:
        MAP[L0['id']] = {'exam_name': L0['exam_name'], 'L1': OrderedDict()}
    for L1 in L1s:
        if L1['exam_name'] in ['NTSE / NSEJS', 'Math & Science Olympiads', 'IPM Olympiads (All India Open Mathematics Scholarship Exam)']:
            continue
        MAP[L1['parent_id']]['L1'][L1['id']] = {'exam_name': L1['exam_name'], 'L2': OrderedDict()}
    for L2 in L2s:
        L2_parent = L2['parent_id']
        for _, L0 in MAP.items():
            if L0['L1'].get(L2_parent):
                L0['L1'][L2_parent]['L2'][L2['id']] = {'exam_name': L2['exam_name']}
                break
    return MAP


async def createPackL1(pool, L1_id, L1_name, pack_type, exception_L2s=[]):
    msg = "Buy the best online tests available for %s in the lowest price.<br>This will cover all the exams listed below:<br><ul>%s</ul>"
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
            L2s = await connection.fetch(q, L1_id)

    # Generate message
    x = ""
    for L2 in L2s:
        if L2['exam_name'] in exception_L2s:
            continue
        x += "<li>%s</li>" % L2['exam_name']
    msg = msg % (L1_name, x)

    # Create the flavours
    flavours = [(30, 298, 149), (60, 498, 249), (90, 698, 349), (365, 1098, 549)]
    for fl in flavours:
        print('\tL1 Flavour:', fl)
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO
                        eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility)
                    VALUES
                        ($1, $2, $3, $4, $5, $6, 9)
                    RETURNING
                        ID
                    '''
                pid = await connection.fetchval(q, L1_name, pack_type, msg, fl[2], fl[1], fl[0])
                for L2 in L2s:
                    # Leaev the L2's that belong to the exceptional cases
                    if L2['exam_name'] in exception_L2s:
                        continue

                    q = '''
                        INSERT INTO
                            eg_examid_package_map (exam_id, package_id)
                        VALUES
                            ($1, $2)
                        '''
                    await connection.execute(q, L2['id'], pid)

async def createPackL2(pool, L2_id, L2_name, pack_type, flavours=None):
    msg = "Buy the best online tests available for %s in the lowest price." % L2_name

    # Create the flavours
    if flavours is None:
        flavours = [(30, 198, 99), (90, 398, 199), (180, 598, 299), (365, 998, 499)]
    for fl in flavours:
        print('\tL2 Flavour:', fl)
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = '''
                    INSERT INTO
                        eg_exam_packages (pack_name, pack_type, description, price, orig_price, validity, visibility)
                    VALUES
                        ($1, $2, $3, $4, $5, $6, 9)
                    RETURNING
                        ID
                    '''
                pid = await connection.fetchval(q, L2_name, pack_type, msg, fl[2], fl[1], fl[0])
                q = '''
                    INSERT INTO
                        eg_examid_package_map (exam_id, package_id)
                    VALUES
                        ($1, $2)
                    '''
                await connection.execute(q, L2_id, pid)

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    ##############################
    L0_name = 'Government Exams'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Banking'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'SSC'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Civil Services'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Engineering Entrance'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1, ['JEE (Main / Advanced)'])
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            # Skip the exclusive cases
            if L2['exam_name'] == 'JEE (Main / Advanced)':
                await createPackL2(pool, L2['id'], L2['exam_name'], 2, [(365, 1398, 699)])
            else:
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Medical'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1, ['UG Medical Entrance (NEET, AIIMS,JIPMER)'])
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            # Skip the exclusive cases
            if L2['exam_name'] == 'UG Medical Entrance (NEET, AIIMS,JIPMER)':
                await createPackL2(pool, L2['id'], L2['exam_name'], 2, [(365, 1398, 699)])
            else:
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Management'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            if L2['exam_name'] == 'MBA Entrance':
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Graduate Engineering'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            if L2['exam_name'] == 'GATE':
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Railway'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Law, Arts, Commerce'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            if L2['exam_name'] in ['Law Entrance (CLAT/AILET)', 'English Olympiads']:
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Insurance'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'School Level exams'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        for L2 in L2s:
            if L2['exam_name'] in ['CBSE (Classes III-X)', 'Class XI/XII']:
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################
    '''
    ICSE (Classes V-X), 
    '''
    ##############################
    L0_name = 'Foreign Education'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Defence & Police'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Skill, Aptitude and Language Test'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Teaching'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Fashion'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################

    ##############################
    L0_name = 'Others'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1)
    ##############################


async def event_specific():
    '''
    Run History
        1. L2 packages didn't exist for L1 "ICSE (Classes V-X)" lying in L0 "School Level exams"
        2. L2 packages didn't exist for L1 "CBSE (Classes III-X)", "Class XI/XII" lying in L0 "School Level exams"
    '''
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    
    ##############################
    L0_name = 'Medical'
    print(L0_name)
    q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE exam_name=$1 AND level=0) AND level=1;"
    async with pool.acquire() as connection:
        async with connection.transaction():
            L1s = await connection.fetch(q, L0_name)
    for L1 in L1s:
        # Create L1 packages
        await createPackL1(pool, L1['id'], L1['exam_name'], 1, ['NEET'])
        # Create L2 packages
        async with pool.acquire() as connection:
            async with connection.transaction():
                q = "SELECT ID, exam_name FROM eg_exams WHERE parent_id=$1 AND level=2;"
                L2s = await connection.fetch(q, L1['id'])
        if L1['exam_name'] == 'PG Medical Entrance (MDS)':
            continue
        for L2 in L2s:
            # Skip the exclusive cases
            if L2['exam_name'] == 'NEET':
                await createPackL2(pool, L2['id'], L2['exam_name'], 2, [(365, 1398, 699)])
            else:
                await createPackL2(pool, L2['id'], L2['exam_name'], 1)
    ##############################



if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    if 0:
        loop.run_until_complete(main())
    else:
        loop.run_until_complete(event_specific())
