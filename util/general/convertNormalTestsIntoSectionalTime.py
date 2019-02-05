'''
This utility is to convert non-sectional timing tests into the sectional timing version.
So after doing the following checks:
        1. L3 name and ID mentioned in DS
        2. If the origin source of the test in numeric, it should be made sure that its only '1'
            Otherwise skip the test.As other whitelabel could have created the test in that taxonomy
        3. Match sections count in the test with the one in L3 handle
        4. Check whether test already has sectional timing
it updates the database.
'''

from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg, asyncio
import json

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

async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    DS_FORMAT = [
        {
            'L3_id': 14676,
            'L3_name': 'SBI PO Prelims',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                20  *60,
                20  *60,
                20  *60
            ]
        },
        {
            'L3_id': 14678,
            'L3_name': 'SBI Clerk Prelims',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                20  *60,
                20  *60,
                20  *60
            ]
        },
        {
            'L3_id': 14679,
            'L3_name': 'SBI Clerk Mains',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                35  *60,
                45  *60,
                45  *60,
                35  *60
            ]
        },
        {
            'L3_id': 14670,
            'L3_name': 'IBPS PO Prelims',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                20  *60,
                20  *60,
                20  *60
            ]
        },
        {
            'L3_id': 14672,
            'L3_name': 'IBPS Clerk Prelims',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                20  *60,
                20  *60,
                20  *60
            ]
        },
        {
            'L3_id': 14673,
            'L3_name': 'IBPS Clerk Mains',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                35  *60,
                45  *60,
                45  *60,
                35  *60
            ]
        },
        {
            'L3_id': 14671,
            'L3_name': 'IBPS PO Mains',       # This will be used to cross verify
            'all_l5s_convert': [
                # Converting from min to seconds
                60  *60,
                35  *60,
                40  *60,
                45  *60
            ]
        }
    ]

    # Start conversion
    async with pool.acquire() as connection:
        async with connection.transaction():
            for L3_handle in DS_FORMAT:
                print('\n', '--'*15, '\n## Curr L3: ', L3_handle['L3_name'], sep='')
                # Match L3 name
                q = "SELECT section_name FROM eg_sections WHERE ID=$1 AND level=3;"
                l3_name = await connection.fetchval(q, L3_handle['L3_id'])
                if l3_name != L3_handle['L3_name']:
                    # CHECK 1
                    print('@@ ERROR: L3_name error')
                    raise Exception

                # Get all the L5 ids
                q = '''
                    SELECT ET.ID, ET.test_name, ETM.origin_source
                    FROM eg_tests AS ET
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE ET.section_id IN (
                        SELECT ID
                        FROM eg_sections
                        WHERE parent_id = $1 AND level=4
                    )
                    '''
                L5_ids = await connection.fetch(q, L3_handle['L3_id'])
                # Start converting tests into sectional
                for L5_id in L5_ids:
                    print('\tAssessiong test:', L5_id['test_name'])
                    q = "SELECT qdata FROM eg_tests WHERE ID=$1;"
                    res = await connection.fetchrow(q, L5_id['id'])

                    # Check 2
                    if L5_id['origin_source'].isnumeric() and L5_id['origin_source'] != '1':
                        print('\t@@ Skipping test due to origin source:', L5_id['origin_source'])
                        continue

                    qdata = json.loads(res['qdata'])
                    if len(L3_handle['all_l5s_convert']) != len(qdata['sec_details']):
                        # CHECK 3
                        print('@@ ERROR: Sections out of sync')
                        raise Exception

                    if qdata['sec_timing']:
                        # CHECK 4
                        print('@@ ERROR: Test already has sectional timing')
                        raise Exception

                    qdata['sec_timing'] = True
                    print('\t>> Added sectional time header')
                    # Setting below to 1 is to follow the convention as set by test creation in WL Admin
                    qdata['duration'] = 1
                    print('\t>> Updated duration inside qdata to 1')
                    for idx_sec, sec in enumerate(qdata['sec_details']):
                        sec_time = L3_handle['all_l5s_convert'][idx_sec]
                        print('\t\t>> Attaching section time on %s : %s' % (sec['sec_name']['1'], sec_time))
                        sec['sec_time'] = sec_time
                    print()

                    if 1:
                        # Update database
                        qdata = json.dumps(qdata)
                        q = "UPDATE eg_tests SET qdata=$1, duration=$2 WHERE ID=$3;"
                        await connection.fetch(q, qdata, "1", L5_id['id'])

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())