from dotenv import load_dotenv
from os import getenv
from os.path import dirname, join, exists
import glob, os, re
from collections import OrderedDict
from werkzeug.utils import secure_filename

dotenv_path = join(dirname(__file__), '../.env')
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
    DS = []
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

if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main())