from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join
import asyncpg
import asyncio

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

async def main(L5_id):
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = '''
                SELECT L0.exam_name AS L0, L1.exam_name AS L1, L2.exam_name AS L2, L3.section_name AS L3, L4.section_name AS L4, L5.test_name AS L5
                FROM eg_tests AS L5
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                WHERE L5.ID = $1;
                '''
            res = await connection.fetchrow(q, L5_id)
    print('{0} --> {1} --> {2} --> {3} --> {4} --> {5}'.format(res['l0'], res['l1'], res['l2'], res['l3'], res['l4'], res['l5']))

if __name__ == '__main__':
    L5_id = 1234
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(L5_id))