from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists, basename
import asyncpg, asyncio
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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            # ORIGINAL
            L0_L4_MAP_ORIGINAL = dict()
            total = 0
            q = '''
                SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS L4_name
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                WHERE L4.level=4;
                '''
            res = await connection.fetch(q)
            for r in res:
                l0, l1, l2, l3, l4 = r['l0_name'], r['l1_name'], r['l2_name'], r['l3_name'], r['l4_name']
                if l0 not in L0_L4_MAP_ORIGINAL:
                    L0_L4_MAP_ORIGINAL[l0] = dict()
                if l1 not in L0_L4_MAP_ORIGINAL[l0]:
                    L0_L4_MAP_ORIGINAL[l0][l1] = dict()
                if l2 not in L0_L4_MAP_ORIGINAL[l0][l1]:
                    L0_L4_MAP_ORIGINAL[l0][l1][l2] = dict()
                if l3 not in L0_L4_MAP_ORIGINAL[l0][l1][l2]:
                    L0_L4_MAP_ORIGINAL[l0][l1][l2][l3] = set()
                L0_L4_MAP_ORIGINAL[l0][l1][l2][l3].add(l4)
                total += 1
            print('Original total:', total)

            # CURRENT
            L0_L4_MAP_CURRENT = dict()
            total = 0
            q = '''
                SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name, L3.section_name AS l3_name, L4.section_name AS L4_name
                FROM eg_exams AS L0
                INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_1_exam_subscription AS ES_0 ON ES_0.ID = L0.ID
                INNER JOIN eg_1_exam_subscription AS ES_1 ON ES_1.ID = L1.ID
                INNER JOIN eg_1_exam_subscription AS ES_2 ON ES_2.ID = L2.ID
                INNER JOIN eg_1_section_subscription AS ES_3 ON ES_3.ID = L3.ID
                INNER JOIN eg_1_section_subscription AS ES_4 ON ES_4.ID = L4.ID
                WHERE L4.level=4;
                '''
            res = await connection.fetch(q)
            for r in res:
                l0, l1, l2, l3, l4 = r['l0_name'], r['l1_name'], r['l2_name'], r['l3_name'], r['l4_name']
                if l0 not in L0_L4_MAP_CURRENT:
                    L0_L4_MAP_CURRENT[l0] = dict()
                if l1 not in L0_L4_MAP_CURRENT[l0]:
                    L0_L4_MAP_CURRENT[l0][l1] = dict()
                if l2 not in L0_L4_MAP_CURRENT[l0][l1]:
                    L0_L4_MAP_CURRENT[l0][l1][l2] = dict()
                if l3 not in L0_L4_MAP_CURRENT[l0][l1][l2]:
                    L0_L4_MAP_CURRENT[l0][l1][l2][l3] = set()
                L0_L4_MAP_CURRENT[l0][l1][l2][l3].add(l4)
                total += 1
            print('Current total:', total)

            # Calculate missing L0, L1, L2, L3, L4
            for l0, l1_dict in L0_L4_MAP_ORIGINAL.items():
                if l0 not in L0_L4_MAP_CURRENT:
                    print('>> MISSING L0:', l0)
                else:
                    for l1, l2_dict in l1_dict.items():
                        if l1 not in L0_L4_MAP_CURRENT[l0]:
                            print('>> MISSING L1: %s --> %s' % (l0, l1))
                        else:
                            for l2, l3_dict in l2_dict.items():
                                if l2 not in L0_L4_MAP_CURRENT[l0][l1]:
                                    print('>> MISSING L2: %s --> %s --> %s' % (l0, l1, l2))
                                else:
                                    for l3, l4_set in l3_dict.items():
                                        if l3 not in L0_L4_MAP_CURRENT[l0][l1][l2]:
                                            print('>> MISSING L3: %s --> %s --> %s --> %s' % (l0, l1, l2, l3))
                                        else:
                                            for l4 in l4_set:
                                                if l4 not in L0_L4_MAP_CURRENT[l0][l1][l2][l3]:
                                                    print('>> MISSING L4: %s --> %s --> %s --> %s --> %s' % (l0, l1, l2, l3, l4))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())