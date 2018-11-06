'''
> Shashwat Vikram
> 06 Nov 2018   05:04 PM IST

The idea of this utility isto delete the repeated L5s in a L4.
It does this for only the questions brought by TCY, and uses the JS file that is kept in test_id as a chek to find the duplicate.
Its so because these test id, are actually the JS filename that were kept in a folder, and hence have to be unique.
'''

from dotenv import load_dotenv
from os import getenv, makedirs
from os.path import dirname, join, exists
import requests
from collections import OrderedDict
from werkzeug.utils import secure_filename

dotenv_path = join(dirname(__file__), '../../.env')
load_dotenv(dotenv_path)


import asyncpg
import json, time, sys
import asyncio
from bs4 import BeautifulSoup
import threading, queue

PG_CONFIG = {
    'user': getenv('DB_USER'),
    'pass': getenv('DB_PASS'),
    'host': getenv('DB_HOST'),
    'database': getenv('DB_NAME'),
    'port': getenv('DB_PORT')
}
PG_CONFIG['dsn'] = "postgres://%s:%s@%s:%s/%s" % (PG_CONFIG['user'], PG_CONFIG['pass'],
                                                  PG_CONFIG['host'], PG_CONFIG['port'], PG_CONFIG['database'])


async def main(db_commit):
    DELETED_L5s = []
    pool = await asyncpg.create_pool(PG_CONFIG['dsn'])
    async with pool.acquire() as connection:
        async with connection.transaction():
            total = await connection.fetchval("SELECT COUNT(1) FROM eg_test_meta WHERE origin_source=19;")
            last_update, count = time.time(), 0
            q = '''
                SELECT
                    L0.exam_name AS L0_name, L1.exam_name AS L1_name, L2.exam_name AS L2_name, L3.section_name AS L3_name, L4.section_name AS L4_name, L4.ID AS L4_id
                FROM
                    eg_sections AS L4
                INNER JOIN
                    eg_sections AS L3
                ON
                    L3.ID = L4.parent_id
                INNER JOIN
                    eg_exams AS L2
                ON
                    L2.ID = L3.exam_id
                INNER JOIN
                    eg_exams AS L1
                ON
                    L1.ID = L2.parent_id
                INNER JOIN
                    eg_exams AS L0
                ON
                    L0.ID = L1.parent_id
                WHERE L4.level = 4
                AND   L3.level=3
                AND   L2.level=2
                AND   L1.level=1
                AND   L0.level=0
                ORDER BY L0.exam_name, L1.exam_name, L2.exam_name, L3.section_name, L4.section_name;
                '''
            L4s = await connection.fetch(q)
            for L4 in L4s:
                q = "SELECT ET.ID, ET.test_name, ET.qdata FROM eg_tests AS ET INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID WHERE ET.section_id=$1 AND ETM.origin_source=19 ORDER BY ETM.popularity;"
                L5s = await connection.fetch(q, L4['l4_id'])
                msg = ""
                uniques = dict()
                L5_ids_to_delete = []
                for L5 in L5s:
                    count += 1
                    test_name = L5['test_name']
                    qdata = json.loads(L5['qdata'])
                    test_id = qdata['test_id']
                    if test_id in uniques:
                        msg += " * {0} {1} ({2})\n".format(L5['id'], test_name, uniques[test_id])
                        L5_ids_to_delete.append(L5['id'])
                    else:
                        uniques[test_id] = L5['id']
                    if time.time() - last_update > 2:
                        last_update = time.time()
                        print("Progress:", round(count/total*100, 2), end='\r')
                if L5_ids_to_delete:
                    # Print message
                    msg = "\n>> {0} > {1} > {2} > {3} > {4}\n{5}".format(L4['l0_name'], L4['l1_name'], L4['l2_name'], L4['l3_name'], L4['l4_name'], msg)
                    print(msg, end='')
                    DELETED_L5s.extend(L5_ids_to_delete)
                    if db_commit:
                        # Delete from eg_test_session
                        q = "WITH deleted AS (DELETE FROM eg_test_session WHERE test_id = ANY($1::int[]) RETURNING *) SELECT count(1) FROM deleted;"
                        print(" | {0:<15} DELETED: {1}".format('eg_test_session', await connection.fetchval(q, L5_ids_to_delete)))
                        # Delete from eg_ranker
                        q = "WITH deleted AS (DELETE FROM eg_ranker WHERE test_id = ANY($1::int[]) RETURNING *) SELECT count(1) FROM deleted;"
                        print(" | {0:<15} DELETED: {1}".format('eg_ranker', await connection.fetchval(q, L5_ids_to_delete)))
                        # Delete from eg_user_report
                        q = "WITH deleted AS (DELETE FROM eg_user_report WHERE test_id = ANY($1::int[]) RETURNING *) SELECT count(1) FROM deleted;"
                        print(" | {0:<15} DELETED: {1}".format('eg_user_report', await connection.fetchval(q, L5_ids_to_delete)))
                        # Delete from eg_test_meta
                        q = "WITH deleted AS (DELETE FROM eg_test_meta WHERE ID = ANY($1::int[]) RETURNING *) SELECT count(1) FROM deleted;"
                        print(" | {0:<15} DELETED: {1}".format('eg_test_meta', await connection.fetchval(q, L5_ids_to_delete)))
                        # Delete from eg_tests
                        q = "WITH deleted AS (DELETE FROM eg_tests WHERE ID = ANY($1::int[]) RETURNING *) SELECT count(1) FROM deleted;"
                        print(" | {0:<15} DELETED: {1}".format('eg_tests', await connection.fetchval(q, L5_ids_to_delete)))
                if time.time() - last_update > 2:
                    last_update = time.time()
                    print("Progress:", round(count/total*100, 2), end='\r')
            print('\nProgress: 100', ' '*100)

    with open('DELETED_L5s.json', 'w', encoding='utf-8') as f:
        f.write(json.dumps(DELETED_L5s))


if __name__ == '__main__':
    loop = asyncio.get_event_loop()
    loop.run_until_complete(main(db_commit=False))