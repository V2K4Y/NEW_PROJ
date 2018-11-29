'''
This utlity is to automatically add missing packages into eg_examid_package_map,
which can happen when L2 exam were created after the packages.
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


async def main():
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            q = "SELECT * FROM eg_exam_packages WHERE level_applicable=0;"
            L0_packages = await connection.fetch(q)
            for L0_pack in L0_packages:
                q = "SELECT ID FROM eg_exams WHERE parent_id IN (SELECT ID FROM eg_exams WHERE parent_id=$1 AND level=1) AND level=2;"
                L2_ids = [i['id'] for i in await connection.fetch(q, L0_pack['exam_id'])]
                for L2_id in L2_ids:
                    q = "SELECT COUNT(1) FROM eg_examid_package_map WHERE exam_id=$1 AND package_id=$2;"
                    count = await connection.fetchval(q, L2_id, L0_pack['id'])
                    if count == 0:
                        q = "INSERT INTO eg_examid_package_map(exam_id, package_id) VALUES($1, $2);"
                        await connection.execute(q, L2_id, L0_pack['id'])
                        print(' >> Updated eg_examid_package_map for exam id (%s) and L0 package name: %s' % (L2_id, L0_pack['pack_name']))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())