from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio, csv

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
    origin_sources_to_dump = ['ont', 'grd', 'car', 'tcyn', 'kdt']
    source_names =  {
        'ont': 'online_tyari',
        'grd': 'grade_up',
        'car': 'career anna',
        'tcyn': 'tcy online',
        'kdt': 'kd tech'
    }
    async with pool.acquire() as connection:
        async with connection.transaction():
            for origin_source in origin_sources_to_dump:
                q = "SELECT ID FROM eg_test_meta WHERE origin_source=$1;"
                l5_ids = [_['id'] for _ in await connection.fetch(q, origin_source)]
                q = '''
                    SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2, L3.section_name AS L3, L4.section_name AS L4, L5.test_name AS L5
                    FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L5.ID = ANY($1::int[])
                    ORDER BY L0.exam_name, L1.exam_name, L2.exam_name, L3.section_name, L4.section_name, L5.test_name
                    '''
                results = await connection.fetch(q, l5_ids)

                fname = 'org_dumps/%s.csv' % source_names[origin_source]
                with open(fname, 'w') as f:
                    writer = csv.writer(f)
                    writer.writerow(['L0', 'L1', 'L2', 'L3', 'L4', 'L5'])
                    for res in results:
                        writer.writerow([res['l0'], res['l1'], res['l2'], res['l3'], res['l4'], res['l5']])
                # for res in results:
                #     print('{0} --> {1} --> {2} --> {3} --> {4} --> {5}'.format(res['l0'], res['l1'], res['l2'], res['l3'], res['l4'], res['l5']))


if __name__ == '__main__':
    L5_id = 1234
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())