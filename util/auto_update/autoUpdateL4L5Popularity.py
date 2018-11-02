from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
import asyncpg
import json
import asyncio
import json, pickle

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


def getRegexScore(data):
    '''
     Ordering algorithm for L5 in a L4:
        1. Check if a match happens for the following patterns {sab} -> {space, alphabets, brackets}
            P1: '{sab} - 3'         :       E.g.: JEE Main Mock - 31
            P2: '{sab} - 3 {sab}'   :       E.g.: Mock - 14 (Paper - II)
            P3: '{sab} 2'           :       E.g.: Mock Test 2

        P1 regex: (- (\d+)$)        :   Group 3
        P2 regex: (- (\d+) )        :   Group 5
        P3 regex: (\d+$)            :   Group 6
    '''
    all_matched = True
    CAP_GROUPS = [3, 5, 6]
    for d in data:
        res = re.search(r"((- (\d+)$)|(- (\d+) )|(\d+$))", d[1])
        captured = False
        if res:
            for cg in CAP_GROUPS:
                if res.group(cg):
                    d[2] = int(res.group(cg))
                    captured = True
                    break
        if not captured:
            all_matched = False
            break
    ########################
    '''
    Checks:
        1. All names should have numbers extracted
        2. All extracted numbers from name should be different. Becase then we bump into cases, when there are
           numbers, but they don't correspond to our idea.
           E.g.: SSC CHSL Tier - 1, 2016 (01 Feb - Shift - 1), SSC CHSL Tier - 1, 2016 (03 Feb - Shift - 3), ....
                 In these cases, all the names will have the same number "1" extracted out, based on our regex
    '''
    # Check 1
    if not all_matched:
        return None
    # Check 2
    score_diversity = set(d[2] for d in data)
    if len(score_diversity) < len(data):
        return None
    ########################
    return data


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])

    async with pool.acquire() as connection:
        async with connection.transaction():
            ##############################################
            # L5 Sorting
            if 0:
                q = "SELECT ID, section_name FROM eg_sections WHERE level=4;"
                L4_ids = await connection.fetch(q)
                for L4_id in L4_ids:
                    q = "SELECT ID, test_name FROM eg_tests WHERE section_id=$1;"
                    L5s = await connection.fetch(q, L4_id['id'])
                    data_L5 = [[L5['id'], L5['test_name'], 0] for L5 in L5s]
                    if len(data_L5) > 1:
                        data_L5 = getRegexScore(data_L5)
                        if data_L5 is not None:
                            # Show or Update
                            if 1:
                                # Show
                                for i in data_L5:
                                    print(i)
                                print('======================================\n\n')
                            else:
                                # Update
                                for i in data_L5:
                                    q = "UPDATE eg_test_meta SET popularity=$1 WHERE ID=$2;"
                                    await connection.execute(q, i[2], i[0])
            ##############################################
            
            ##############################################
            # L4 Sorting
            if 1:
                q = "SELECT * FROM eg_sections WHERE level=3;"
                L3_ids = await connection.fetch(q)
                for L3_id in L3_ids:
                    q = "SELECT * FROM eg_sections WHERE level=4 AND parent_id=$1;"
                    L4s = await connection.fetch(q, L3_id['id'])
                    data_L4 = [[L4['id'], L4['section_name'], 0] for L4 in L4s]
                    if len(data_L4) > 1:
                        data_L4 = getRegexScore(data_L4)
                        if data_L4 is not None:
                            # Show or Update
                            if 1:
                                # Show
                                for i in data_L4:
                                    i[1] = i[1].encode()
                                    print(i)
                                print('======================================\n\n')
                            else:
                                # Update
                                for i in data_L4:
                                    q = "UPDATE eg_sections SET popularity=$1 WHERE ID=$2;"
                                    await connection.execute(q, i[2], i[0])
            ##############################################


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())